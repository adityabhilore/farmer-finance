import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { db } from '../src/lib/db.js';
import { adminUser, farmer, rs } from './helpers.js';

let main;
let helper;
let clerk;
before(async () => { [main, helper, clerk] = await Promise.all([adminUser(), adminUser(['HELP'], 'Meera'), adminUser(['FARMERS', 'REPORTS'], 'Ravi')]); });
after(() => db.$disconnect());

const PDF = Buffer.from('%PDF-1.4 test file');
const withRecords = async () => {
  const f = await farmer();
  const bill = await f.bill((await f.shop('Kisan Agro')).id, 500, { notes: 'Pay after harvest' });
  await f.pay(bill.id, 200).expect(201);
  return { f, bill, records: `/farmers/${f.id}/records`, photo: `/farmers/${f.id}/purchases/${bill.id}/photo` };
};
const looks = async (f) => (await f.call('get', '/snapshot').expect(200)).body.history.filter((h) => h.action === 'RECORDS_SEEN').length;

test('records are closed to every admin until the farmer allows it, and close when they stop it', async () => {
  const { f, records, photo } = await withRecords();
  for (const admin of [main, helper]) for (const path of [records, photo]) assert.equal((await admin('get', path).expect(403)).body.error.code, 'NOT_ALLOWED');
  assert.equal(await looks(f), 0);
  assert.equal((await helper('get', `/farmers/${f.id}`).expect(200)).body.farmer.supportUntil, null);

  await f.call('post', '/support-access', {}).expect(400);
  const { supportUntil } = (await f.call('post', '/support-access', { allow: true }).expect(200)).body;
  assert.ok(Math.abs(Date.parse(supportUntil) - Date.now() - 24 * 3600_000) < 60_000);
  assert.equal((await f.call('get', '/snapshot').expect(200)).body.user.supportUntil, supportUntil);

  const res = await helper('get', records).expect(200);
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(res.body.shops[0].name, 'Kisan Agro');
  assert.deepEqual([res.body.purchases[0].totalPaise, res.body.payments[0].amountPaise, res.body.purchases[0].notes], [rs(500), rs(200), 'Pay after harvest']);
  assert.ok(!JSON.stringify(res.body).includes('passwordHash') && !JSON.stringify(res.body).includes('photoKey'));
  assert.equal((await clerk('get', records).expect(403)).body.error.code, 'NO_RIGHT');
  assert.equal((await clerk('get', photo).expect(403)).body.error.code, 'NO_RIGHT');

  await f.call('post', '/support-access', { allow: false }).expect(200);
  await helper('get', records).expect(403);
  await main('get', photo).expect(403);
});

test('it ends by itself after a day', async () => {
  const { f, records } = await withRecords();
  await f.call('post', '/support-access', { allow: true }).expect(200);
  await helper('get', records).expect(200);
  await db.user.update({ where: { id: f.id }, data: { supportUntil: new Date(Date.now() - 1000) } });
  await helper('get', records).expect(403);
});

test('the farmer sees that support looked, and Activity shows who, once for each permission', async () => {
  const { f, records } = await withRecords();
  await f.call('post', '/support-access', { allow: true }).expect(200);
  await Promise.all(Array.from({ length: 5 }, () => helper('get', records).expect(200)));
  await main('get', records).expect(200);
  assert.equal(await looks(f), 1);
  const log = () => db.adminLog.findMany({ where: { farmerId: f.id, action: 'RECORDS_SEEN' } });
  assert.deepEqual((await log()).map((a) => a.adminId).sort(), [helper.id, main.id].sort());

  await f.call('post', '/support-access', { allow: false }).expect(200);
  await f.call('post', '/support-access', { allow: true }).expect(200);
  await helper('get', records).expect(200);
  assert.equal(await looks(f), 2);
  assert.equal((await log()).length, 3);
});

test('one permission opens one farmer only, and nothing can be changed with it', async () => {
  const [a, b] = await Promise.all([withRecords(), withRecords()]);
  await a.f.call('post', '/support-access', { allow: true }).expect(200);
  await helper('get', b.records).expect(403);
  await helper('get', `/farmers/${a.f.id}/purchases/${b.bill.id}/photo`).expect(404);
  await helper('get', a.photo).expect(404); // this bill has no photo
  await helper('get', `/farmers/${randomUUID()}/records`).expect(404);
  await helper('get', `/farmers/${helper.id}/records`).expect(404);
  for (const method of ['post', 'put', 'patch', 'delete']) for (const path of [a.records, a.photo, `/farmers/${a.f.id}/purchases/${a.bill.id}`]) await helper(method, path, { totalPaise: 1 }).expect(404);
  // An admin's login does not work as a farmer's, and an admin cannot give the permission.
  const asAdmin = a.f.as(main.token);
  await asAdmin('post', '/support-access', { allow: true }).expect(403);
  await asAdmin('put', `/purchases/${a.bill.id}`, {}).expect(403);
});

test('the bill photo opens with a short link while it is allowed', async () => {
  const { f, bill, photo } = await withRecords();
  await f.call('post', `/purchases/${bill.id}/photo`).attach('photo', PDF, 'bill.pdf').expect(201);
  await helper('get', photo).expect(403);
  await f.call('post', '/support-access', { allow: true }).expect(200);
  const { url } = (await helper('get', photo).expect(200)).body;
  const { exp, iat } = JSON.parse(Buffer.from(url.split('/').at(-1).split('.')[1], 'base64url'));
  assert.equal(exp - iat, 60);
});
