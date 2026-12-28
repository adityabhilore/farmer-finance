import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { hashPassword } from '../src/routes/auth.js';
import { details, farmer, newMobile } from './helpers.js';

let admin;
before(async () => {
  const mobile = newMobile();
  await db.user.create({
    data: { role: 'ADMIN', name: 'Asha', mobile, passwordHash: await hashPassword('admin-pass'), village: '', taluka: '', district: '', state: '' },
  });
  const { token } = (await request(app).post('/api/admin/login').send({ mobile, password: 'admin-pass' }).expect(200)).body;
  admin = (method, path, data) => request(app)[method](`/api/admin${path}`).set('Authorization', `Bearer ${token}`).send(data);
});
after(() => db.$disconnect());

const person = () => { const { password, ...rest } = details(); return { ...rest, crop: 'onion', language: 'hi' }; };
const signIn = (mobile, password) => request(app).post('/api/auth/login').send({ mobile, password });
const logOf = async (id) => (await db.adminLog.findMany({ where: { farmerId: id }, orderBy: { createdAt: 'asc' } }));

test('an admin adds a farmer, who must choose a password before anything opens', async () => {
  const info = person();
  const wrong = await admin('post', '/farmers', { ...info, name: ' ', mobile: '12' }).expect(400);
  assert.deepEqual(wrong.body.error.fields, { name: 'required', mobile: 'badMobile' });
  const { farmer: added, temporaryPassword } = (await admin('post', '/farmers', info).expect(201)).body;
  assert.equal((await admin('post', '/farmers', info).expect(409)).body.error.fields.mobile, 'mobileTaken');

  const { token, user } = (await signIn(info.mobile, temporaryPassword).expect(200)).body;
  assert.ok(user.mustChangePassword && user.crop === 'onion' && user.language === 'hi');
  const as = (method, path, data, t = token) => request(app)[method](`/api${path}`).set('Authorization', `Bearer ${t}`).send(data);
  await as('get', '/snapshot').expect(403);
  const fresh = (await as('post', '/auth/change-password', { currentPassword: temporaryPassword, newPassword: 'my-own-pass' }).expect(200)).body.token;
  const snap = (await as('get', '/snapshot', undefined, fresh).expect(200)).body;
  assert.deepEqual(snap.history.map((h) => [h.entity, h.action]), [['ACCOUNT', 'ADDED']]);
  assert.deepEqual((await logOf(added.id)).map((a) => a.action), ['ACCOUNT_ADDED']);
});

test('corrected details reach the phone, the farmer sees what changed, and the admin list keeps only which ones', async () => {
  const [f, other] = [await farmer(), await farmer()];
  const { password, id, call, as, shop, farm, bill, pay, ...info } = f;
  const now = { ...info, crop: 'grape', language: 'mr' };
  await admin('put', `/farmers/${id}`, now).expect(200); // nothing changed, nothing written
  assert.equal((await admin('put', `/farmers/${id}`, { ...now, mobile: other.mobile }).expect(409)).body.error.fields.mobile, 'mobileTaken');
  assert.equal((await logOf(id)).length, 0);

  const mobile = newMobile();
  await admin('put', `/farmers/${id}`, { ...now, mobile, village: 'Pimpalgaon' }).expect(200);
  const snap = (await call('get', '/snapshot').expect(200)).body; // still signed in
  assert.equal(snap.user.mobile, mobile);
  assert.equal(snap.user.village, 'Pimpalgaon');
  assert.ok(!('passwordHash' in snap.user));
  const [entry] = snap.history;
  assert.deepEqual([entry.action, entry.before, entry.after], ['DETAILS_CHANGED', { mobile: f.mobile, village: 'Ozar' }, { mobile, village: 'Pimpalgaon' }]);
  const [logged] = await logOf(id);
  assert.deepEqual([logged.action, logged.details], ['DETAILS_CHANGED', ['mobile', 'village']]);
  await signIn(f.mobile, password).expect(401);
  await signIn(mobile, password).expect(200);
});

test('an admin deletes an account only with its mobile number, and only a farmer’s account', async () => {
  const [f, other] = [await farmer(), await farmer()];
  const bill = await f.bill((await f.shop()).id, 500);
  await f.pay(bill.id, 100).expect(201);
  await f.call('post', '/help', { topic: 'APP' }).expect(201);
  assert.equal((await admin('post', `/farmers/${f.id}/delete`, { mobile: other.mobile }).expect(400)).body.error.fields.mobile, 'otherMobile');
  await admin('post', `/farmers/${f.id}/delete`, {}).expect(400);
  assert.equal(await db.purchase.count({ where: { farmerId: f.id } }), 1);

  await admin('post', `/farmers/${f.id}/delete`, { mobile: f.mobile }).expect(200);
  assert.equal(await db.user.count({ where: { id: f.id } }), 0);
  for (const table of ['shop', 'purchase', 'payment', 'history', 'helpRequest']) assert.equal(await db[table].count({ where: { farmerId: f.id } }), 0, table);
  assert.equal(await db.user.count({ where: { id: other.id } }), 1);
  await admin('post', `/farmers/${f.id}/delete`, { mobile: f.mobile }).expect(404);
  const [last] = await db.adminLog.findMany({ where: { action: 'ACCOUNT_DELETED' } });
  assert.ok(last && !JSON.stringify(last).includes(f.mobile) && !JSON.stringify(last).includes(f.id));

  const boss = await db.user.findFirst({ where: { role: 'ADMIN', name: 'Asha' } });
  await admin('post', `/farmers/${boss.id}/delete`, { mobile: boss.mobile }).expect(404);
  await admin('put', `/farmers/${boss.id}`, person()).expect(404);
});

test('a question waits for support, is answered once, and belongs to one farmer', async () => {
  const [f, other] = [await farmer(), await farmer()];
  assert.deepEqual((await f.call('post', '/help', { topic: 'OTHER', text: ' ' }).expect(400)).body.error.fields, { text: 'required' });
  const id = crypto.randomUUID();
  await f.call('post', '/help', { id, topic: 'BILL', text: 'Total is wrong' }).expect(201);
  await f.call('post', '/help', { id, topic: 'BILL', text: 'Total is wrong' }).expect(200); // sent twice, saved once
  await other.call('post', '/help', { id, topic: 'BILL' }).expect(409);
  for (let i = 0; i < 4; i++) await f.call('post', '/help', { topic: 'APP' }).expect(201);
  assert.equal((await f.call('post', '/help', { topic: 'APP' }).expect(409)).body.error.code, 'HELP_FULL');

  const waiting = (await admin('get', '/help').expect(200)).body.help.find((h) => h.id === id);
  assert.deepEqual([waiting.text, waiting.farmer.mobile], ['Total is wrong', f.mobile]);
  assert.ok((await admin('get', '/help/waiting').expect(200)).body.waiting >= 5);
  await admin('post', `/help/${id}/done`, { answer: 'Open the bill and tap Correct.' }).expect(200);
  assert.equal((await admin('post', `/help/${id}/done`, { answer: 'Again' }).expect(409)).body.error.code, 'ALREADY_DONE');
  await admin('post', `/help/${other.id}/done`, { answer: '' }).expect(404);
  assert.ok((await admin('get', '/help?status=done').expect(200)).body.help.some((h) => h.id === id));

  const mine = (await f.call('get', '/snapshot').expect(200)).body.help;
  assert.equal(mine.length, 5);
  assert.equal(mine.find((h) => h.id === id).answer, 'Open the bill and tap Correct.');
  assert.deepEqual((await other.call('get', '/snapshot').expect(200)).body.help, []);
  assert.deepEqual((await logOf(f.id)).map((a) => [a.action, a.details]), [['HELP_DONE', null]]);
  for (const [method, path] of [['get', '/help'], ['get', '/help/waiting'], ['post', `/help/${id}/done`], ['post', '/farmers'], ['put', `/farmers/${other.id}`], ['post', `/farmers/${other.id}/delete`]]) {
    await f.call(method, `/admin${path}`).expect(403);
  }
});

test('farmers who have not opened the app for 30 days can be listed', async () => {
  const [never, old, used] = [await farmer(), await farmer(), await farmer()];
  await used.call('get', '/snapshot').expect(200);
  await db.user.update({ where: { id: old.id }, data: { lastSeenAt: new Date(Date.now() - 40 * 86400_000) } });
  const listed = async (f) => (await admin('get', `/farmers?status=quiet&search=${f.mobile}`).expect(200)).body.total;
  assert.deepEqual([await listed(never), await listed(old), await listed(used)], [1, 1, 0]);
});
