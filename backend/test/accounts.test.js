import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MAX_BILL_FILE_BYTES } from '@hishob/shared';
import { app } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { hashPassword } from '../src/routes/auth.js';
import { details, farmer, item, newMobile } from './helpers.js';

after(() => db.$disconnect());

test('register, sign in, and never return the password hash', async () => {
  const f = await farmer();
  const res = await request(app).post('/api/auth/login').send({ mobile: `+91 ${f.mobile}`, password: f.password }).expect(200);
  assert.equal(res.body.user.name, 'Test Farmer');
  assert.ok(!JSON.stringify(res.body).includes('passwordHash'));
  await request(app).post('/api/auth/login').send({ mobile: f.mobile, password: 'wrong-one' }).expect(401);
  await request(app).post('/api/auth/register').send({ ...details(), mobile: f.mobile }).expect(409);
  const bad = await request(app).post('/api/auth/register').send({ mobile: '123' }).expect(400);
  assert.equal(bad.body.error.fields.mobile, 'badMobile');
  await request(app).get('/api/dashboard').expect(401);
});

test('one farmer can never read or change another farmer’s records', async () => {
  const [a, b] = [await farmer(), await farmer()];
  const shop = await a.shop();
  const bill = await a.bill(shop.id, 1000);
  const pay = (await a.pay(bill.id, 100).expect(201)).body.payment;
  const body = { reason: 'x', shopId: shop.id, purchaseDate: '2026-01-10', items: [item(1)] };
  await b.call('get', `/shops/${shop.id}`).expect(404);
  await b.call('put', `/shops/${shop.id}`, { name: 'Mine' }).expect(404);
  await b.call('post', `/shops/${shop.id}/archive`).expect(404);
  await b.call('get', `/purchases/${bill.id}`).expect(404);
  await b.call('put', `/purchases/${bill.id}`, body).expect(404);
  await b.call('post', `/purchases/${bill.id}/void`, { reason: 'x' }).expect(404);
  await b.call('get', `/purchases/${bill.id}/photo`).expect(404);
  await b.call('post', '/purchases', body).expect(404);
  await b.pay(bill.id, 10).expect(404);
  await b.pay(bill.id, 10, { id: pay.id }).expect(404);
  await b.call('post', `/payments/${pay.id}/void`, { reason: 'x' }).expect(404);
  await b.call('post', '/shops', { id: shop.id, name: 'x' }).expect(409);
  const snap = (await b.call('get', '/snapshot').expect(200)).body;
  assert.deepEqual([snap.shops, snap.purchases, snap.payments, snap.history], [[], [], [], []]);
});

test('bill photos and PDFs: real files only, private short-lived link', async () => {
  const f = await farmer();
  const bill = await f.bill((await f.shop()).id, 100);
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
  const token = (await request(app).post('/api/auth/login').send(f)).body.token;
  const send = (buffer) =>
    request(app).post(`/api/purchases/${bill.id}/photo`).set('Authorization', `Bearer ${token}`).attach('photo', buffer, 'bill.png');
  await send(Buffer.from('<script>alert(1)</script>')).expect(400);
  assert.equal((await send(png).expect(201)).body.purchase.hasPhoto, true);
  const { url } = (await f.call('get', `/purchases/${bill.id}/photo`).expect(200)).body;
  const path = new URL(url).pathname;
  assert.equal((await request(app).get(path).expect(200)).headers['content-type'], 'image/png');
  await request(app).get(`${path}x`).expect(404);

  const pdf = Buffer.from('%PDF-1.4\n%%EOF\n');
  assert.equal((await send(pdf).expect(201)).body.purchase.isPdf, true);
  const opened = (await f.call('get', `/purchases/${bill.id}/photo`).expect(200)).body;
  assert.equal(opened.isPdf, true);
  assert.equal((await request(app).get(new URL(opened.url).pathname).expect(200)).headers['content-type'], 'application/pdf');
  const tooBig = await send(Buffer.concat([pdf, Buffer.alloc(MAX_BILL_FILE_BYTES)])).expect(400);
  assert.equal(tooBig.body.error.code, 'BAD_PHOTO');
});

test('deleting an account needs the password and removes every record and photo, only for that farmer', async () => {
  const [f, other] = [await farmer(), await farmer()];
  const add = async (who) => {
    const farm = await who.farm();
    const bill = await who.bill((await who.shop()).id, 100, { items: [item(100, { shares: [{ farmId: farm.id, quantity: 1 }] })] });
    await who.pay(bill.id, 40).expect(201);
    const { token } = (await request(app).post('/api/auth/login').send(who).expect(200)).body;
    const send = () => request(app).post(`/api/purchases/${bill.id}/photo`).set('Authorization', `Bearer ${token}`)
      .attach('photo', Buffer.from('%PDF-1.4\n%%EOF\n'), 'bill.pdf').expect(201);
    const link = async () => new URL((await who.call('get', `/purchases/${bill.id}/photo`).expect(200)).body.url).pathname;
    await send();
    const replaced = await link();
    await send();
    return [replaced, await link()];
  };
  const [replaced, photo] = await add(f);
  const [, otherPhoto] = await add(other);
  await request(app).get(replaced).expect(404);
  await request(app).get(photo).expect(200);

  assert.equal((await f.call('post', '/auth/delete-account', { password: 'wrong-one' }).expect(400)).body.error.fields.password, 'wrongPassword');
  await f.call('post', '/auth/delete-account', {}).expect(400);
  await request(app).post('/api/auth/delete-account').send({ password: f.password }).expect(401);
  assert.equal((await f.call('get', '/snapshot').expect(200)).body.purchases.length, 1);

  await f.call('post', '/auth/delete-account', { password: f.password }).expect(200);
  await f.call('get', '/snapshot').expect(401);
  await request(app).post('/api/auth/login').send(f).expect(401);
  await request(app).get(photo).expect(404);
  const left = await Promise.all(['shop', 'farm', 'purchase', 'payment', 'history'].map((kind) => db[kind].count({ where: { farmerId: f.id } })));
  assert.deepEqual(left, [0, 0, 0, 0, 0]);

  const kept = (await other.call('get', '/snapshot').expect(200)).body;
  assert.deepEqual([kept.shops.length, kept.farms.length, kept.purchases.length, kept.payments.length], [1, 1, 1, 1]);
  await request(app).get(otherPhoto).expect(200);
  const again = (await request(app).post('/api/auth/register').send({ ...details(), mobile: f.mobile }).expect(201)).body;
  assert.deepEqual((await f.as(again.token)('get', '/snapshot').expect(200)).body.purchases, []);
});

test('admin manages accounts, sees no money, and a reset forces a new password', async () => {
  const f = await farmer();
  await f.bill((await f.shop()).id, 4321);
  const mobile = newMobile();
  await db.user.create({
    data: { role: 'ADMIN', name: 'A', rights: ['TEAM'], mobile, passwordHash: await hashPassword('admin-pass'), village: '', taluka: '', district: '', state: '' },
  });
  await request(app).post('/api/admin/login').send(f).expect(401);
  await request(app).post('/api/auth/login').send({ mobile, password: 'admin-pass' }).expect(401);
  const { token } = (await request(app).post('/api/admin/login').send({ mobile, password: 'admin-pass' }).expect(200)).body;
  const admin = f.as(token);
  await admin('get', '/dashboard').expect(403);
  await f.call('get', '/admin/farmers').expect(403);
  const list = await admin('get', `/admin/farmers?search=${f.mobile}`).expect(200);
  assert.equal(list.body.total, 1);
  const seen = JSON.stringify([list.body, (await admin('get', '/admin/overview').expect(200)).body, (await admin('get', `/admin/farmers/${f.id}`)).body]);
  assert.ok(!/paise|432100|passwordHash/i.test(seen));

  const { temporaryPassword } = (await admin('post', `/admin/farmers/${f.id}/reset-password`).expect(200)).body;
  await f.call('get', '/dashboard').expect(401);
  const temp = (await request(app).post('/api/auth/login').send({ mobile: f.mobile, password: temporaryPassword }).expect(200)).body;
  assert.equal((await f.as(temp.token)('get', '/snapshot').expect(403)).body.error.code, 'PASSWORD_CHANGE_REQUIRED');
  const fresh = (await f.as(temp.token)('post', '/auth/change-password', { currentPassword: temporaryPassword, newPassword: 'brand-new-1' }).expect(200)).body;
  const snap = (await f.as(fresh.token)('get', '/snapshot').expect(200)).body;
  assert.ok(snap.history.some((h) => h.action === 'PASSWORD_RESET'));

  await admin('post', `/admin/farmers/${f.id}/status`, { isActive: false }).expect(200);
  await f.as(fresh.token)('get', '/snapshot').expect(401);
  await request(app).post('/api/auth/login').send({ mobile: f.mobile, password: 'brand-new-1' }).expect(403);

  // A farmer without the app can delete the account on the website with the temporary password.
  const g = await farmer();
  const given = (await admin('post', `/admin/farmers/${g.id}/reset-password`).expect(200)).body.temporaryPassword;
  const once = (await request(app).post('/api/auth/login').send({ mobile: g.mobile, password: given }).expect(200)).body.token;
  await g.as(once)('post', '/auth/delete-account', { password: given }).expect(200);
  assert.equal(await db.user.count({ where: { id: g.id } }), 0);
  await admin('post', '/auth/delete-account', { password: 'admin-pass' }).expect(403);
});
