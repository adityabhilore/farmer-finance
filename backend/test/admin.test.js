import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { todayIST } from '@hishob/shared';
import { app } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { adminUser, farmer } from './helpers.js';

let admin;
let outsider;
before(async () => {
  outsider = await farmer();
  admin = outsider.as((await adminUser()).token);
});
after(() => db.$disconnect());

const inDays = (n) => todayIST(new Date(Date.now() + n * 86400_000));
const message = (extra) => ({ texts: { mr: { title: 'नमस्कार', text: 'उद्या सर्व्हर बंद असेल.' } }, endsOn: inDays(3), ...extra });
const seenBy = async (f) => (await f.call('get', '/snapshot').expect(200)).body.notices;
const actions = async () => (await admin('get', '/admin/log').expect(200)).body.actions;

test('settings reach everyone, wrong ones are refused, and each change is written down', async () => {
  const empty = { supportPhone: '', owner: '', contact: '', updated: '', backupDays: '' };
  assert.deepEqual((await request(app).get('/api/app-info').expect(200)).body.info, empty);
  const wrong = await admin('put', '/admin/settings', { ...empty, supportPhone: 'call me', updated: '2027-02-31', backupDays: '0' }).expect(400);
  assert.deepEqual(wrong.body.error.fields, { supportPhone: 'badPhone', updated: 'badDate', backupDays: 'badDays' });

  const filled = { ...empty, supportPhone: '1800 123 456', owner: 'Hishob Test' };
  await admin('put', '/admin/settings', filled).expect(200);
  await admin('put', '/admin/settings', filled).expect(200); // nothing changed, so nothing is written down
  assert.deepEqual((await request(app).get('/api/app-info').expect(200)).body.info, filled);
  assert.deepEqual((await outsider.call('get', '/snapshot').expect(200)).body.info, filled);
  const changes = (await actions()).filter((a) => a.action === 'SETTINGS_CHANGED');
  assert.equal(changes.length, 1);
  assert.equal(changes[0].admin.name, 'Asha');
  assert.deepEqual(changes[0].details, [{ key: 'supportPhone', from: '', to: '1800 123 456' }, { key: 'owner', from: '', to: 'Hishob Test' }]);
});

test('a message reaches only the farmers it is for, until it ends or is stopped', async () => {
  const [nashik, sangli] = [await farmer(), await farmer()];
  await sangli.call('patch', '/auth/me', { district: 'Sangli', crop: 'onion', language: 'hi' }).expect(200);
  const send = async (extra) => (await admin('post', '/admin/notices', message(extra)).expect(201)).body.notice.id;

  const everyone = await send();
  const onion = await send({ districts: ['Sangli', 'Solapur'], crops: ['onion'], languages: ['hi'] });
  await send({ districts: ['Sangli'], crops: ['grape'] }); // nobody grows grapes there
  const ended = await send();
  await db.notice.update({ where: { id: ended }, data: { endsOn: new Date(inDays(-1)) } });
  assert.deepEqual((await seenBy(nashik)).map((n) => n.id), [everyone]);
  assert.deepEqual((await seenBy(sangli)).map((n) => n.id), [onion, everyone]);
  assert.deepEqual(Object.keys((await seenBy(nashik))[0]).sort(), ['createdAt', 'endsOn', 'id', 'texts']);

  const count = async (body) => (await admin('post', '/admin/notices/audience', body).expect(200)).body.farmers;
  assert.equal(await count({ districts: ['Sangli'], crops: ['onion'] }), 1);
  assert.equal(await count({ districts: ['Sangli'], crops: ['grape'] }), 0);
  const list = (await admin('get', '/admin/notices').expect(200)).body;
  assert.equal(list.notices.find((n) => n.id === onion).farmers, 1);

  await admin('post', `/admin/notices/${onion}/stop`).expect(200);
  await admin('post', `/admin/notices/${onion}/stop`).expect(200); // again changes nothing
  assert.deepEqual((await seenBy(sangli)).map((n) => n.id), [everyone]);
  assert.equal((await actions()).filter((a) => a.action === 'MESSAGE_STOPPED' && a.notice.id === onion).length, 1);
  await admin('post', `/admin/notices/${outsider.id}/stop`).expect(404);
});

test('a message needs words and a day that is not over, and is sent once', async () => {
  const fields = async (extra) => (await admin('post', '/admin/notices', message(extra)).expect(400)).body.error.fields;
  assert.deepEqual(await fields({ texts: {} }), { texts: 'needText' });
  assert.deepEqual(await fields({ texts: { hi: { title: 'नमस्ते', text: ' ' } } }), { 'texts.hi.text': 'required' });
  assert.deepEqual(await fields({ endsOn: inDays(-1) }), { endsOn: 'pastDate' });
  const id = crypto.randomUUID();
  await admin('post', '/admin/notices', message({ id })).expect(201);
  assert.equal((await admin('post', '/admin/notices', message({ id })).expect(409)).body.error.code, 'ALREADY_SAVED');
  assert.equal((await actions()).filter((a) => a.notice?.id === id).length, 1);
});

test('farmers cannot run the app, and the list of actions keeps nothing personal after an account is deleted', async () => {
  for (const [method, path] of [['get', '/log'], ['get', '/settings'], ['put', '/settings'], ['get', '/notices'], ['post', '/notices'], ['post', '/notices/audience']]) {
    await outsider.call(method, `/admin${path}`).expect(403);
    await request(app)[method](`/api/admin${path}`).expect(401);
  }
  const f = await farmer();
  await admin('post', `/admin/farmers/${f.id}/status`, { isActive: false }).expect(200);
  await admin('post', `/admin/farmers/${f.id}/status`, { isActive: true }).expect(200);
  const { temporaryPassword } = (await admin('post', `/admin/farmers/${f.id}/reset-password`).expect(200)).body;
  const mine = (await actions()).filter((a) => a.farmer?.id === f.id);
  assert.deepEqual(mine.map((a) => a.action), ['PASSWORD_RESET', 'ACCOUNT_RESUMED', 'ACCOUNT_PAUSED']);
  assert.ok(!JSON.stringify(mine).includes(temporaryPassword) && !JSON.stringify(mine).includes(f.mobile));

  const { token } = (await request(app).post('/api/auth/login').send({ mobile: f.mobile, password: temporaryPassword }).expect(200)).body;
  await f.as(token)('post', '/auth/delete-account', { password: temporaryPassword }).expect(200);
  const left = await db.adminLog.findMany({ where: { id: { in: mine.map((a) => a.id) } } });
  assert.equal(left.length, 3);
  assert.ok(!JSON.stringify(left).includes(f.id));
});

test('farmers are found by mobile number in any form and by words in any order, and % is only a letter', async () => {
  const f = await farmer();
  const village = `Dindori-${f.mobile.slice(-6)}`;
  await f.call('patch', '/auth/me', { name: 'Ramesh Vitthal Patil', village }).expect(200);
  const find = async (search) => (await admin('get', `/admin/farmers?search=${encodeURIComponent(search)}`).expect(200)).body.farmers.map((x) => x.id);
  const spaced = `${f.mobile.slice(0, 5)} ${f.mobile.slice(5)}`;
  for (const search of [f.mobile, spaced, `+91 ${spaced}`, `0${f.mobile}`, f.mobile.slice(2, 9), village, `patil RAMESH ${village}`]) assert.deepEqual(await find(search), [f.id], search);
  for (const search of [`Suresh ${village}`, '%', '_', '\\', `${village.slice(0, 5)}%`]) assert.deepEqual(await find(search), [], search);
  assert.ok((await find('\0')).length > 0); // an empty search
});

test('letters that the database cannot keep are taken out, and a broken address gets a clear answer', async () => {
  const f = await farmer();
  const { shop } = (await f.call('post', '/shops', { name: 'Kisan\0 Agro \ud83c' }).expect(201)).body;
  assert.equal(shop.name, 'Kisan Agro \ufffd');
  const { notice } = (await admin('post', '/admin/notices', { texts: { mr: { title: 'Rain\0', text: 'Cut \ud83c' } }, endsOn: '2099-01-01', districts: ['Nowhere'] }).expect(201)).body;
  assert.equal(notice.texts.mr.title, 'Rain');
  await admin('get', '/admin/farmers?district=%00').expect(200);
  assert.equal((await admin('get', '/admin/farmers/%E0%A4%A').expect(400)).body.error.code, 'INVALID');
});
