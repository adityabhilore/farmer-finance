import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { todayIST } from '@hishob/shared';
import { app } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { adminUser, farmer, newMobile } from './helpers.js';

let boss;
before(async () => { boss = await adminUser(); });
after(() => db.$disconnect());
const lastLog = (action) => db.adminLog.findFirst({ where: { adminId: boss.id, action }, orderBy: { createdAt: 'desc' } });

test('each admin opens only what their login allows', async () => {
  const f = await farmer();
  const routes = {
    FARMERS: [['get', '/farmers'], ['post', '/farmers'], ['put', `/farmers/${f.id}`], ['post', `/farmers/${f.id}/reset-password`]],
    HELP: [['get', '/farmers'], ['get', `/farmers/${f.id}`], ['get', '/help'], ['get', '/help/waiting']],
    MESSAGES: [['get', '/notices'], ['post', '/notices'], ['post', '/notices/audience']],
    SETTINGS: [['get', '/settings'], ['put', '/settings'], ['get', '/lists'], ['post', '/lists']],
    REPORTS: [['get', '/reports']],
    TEAM: [['get', '/team'], ['post', '/team'], ['get', '/log'], ['post', `/farmers/${f.id}/delete`]],
  };
  const all = Object.values(routes).flat();
  for (const right of Object.keys(routes)) {
    const admin = await adminUser([right]);
    for (const [method, path] of all) {
      const allowed = right === 'TEAM' || routes[right].some(([m, p]) => m === method && p === path) || (right === 'FARMERS' && method === 'get' && path === `/farmers/${f.id}`);
      if (allowed && method !== 'get') continue; // those have their own tests
      const res = await admin(method, path);
      assert.equal(res.status, allowed ? 200 : 403, `${right} ${method} ${path}`);
      if (!allowed) assert.equal(res.body.error.code, 'NO_RIGHT');
    }
    const overview = (await admin('get', '/overview').expect(200)).body;
    assert.equal(overview.actions.length > 0, right === 'TEAM');
    // The dashboard gives names and charts only to those who may open the page they come from.
    assert.equal(overview.newest.length > 0, ['TEAM', 'FARMERS', 'HELP'].includes(right));
    assert.equal(overview.charts !== null, ['TEAM', 'REPORTS'].includes(right));
    assert.ok(overview.usedToday > 0);
  }
  assert.equal(await db.user.count({ where: { id: f.id } }), 1);
  await f.call('get', '/admin/team').expect(403);
});

test('a main admin adds, limits, pauses and resets other admins, but never their own login', async () => {
  const mobile = newMobile();
  const body = { name: 'Ravi', mobile, rights: ['HELP'] };
  assert.deepEqual((await boss('post', '/team', { name: '', mobile: '1', rights: [] }).expect(400)).body.error.fields, { name: 'required', mobile: 'badMobile', rights: 'chooseOne' });
  const added = (await boss('post', '/team', body).expect(201)).body;
  await boss('post', '/team', body).expect(409);
  assert.ok(!JSON.stringify(added.team).includes('passwordHash'));
  const { id } = added.team.find((a) => a.mobile === mobile);

  const signIn = (password) => request(app).post('/api/admin/login').send({ mobile, password });
  const as = (token, method, path, data) => request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`).send(data);
  const { token } = (await signIn(added.temporaryPassword).expect(200)).body;
  assert.ok((await as(token, 'get', '/admin/me').expect(200)).body.me.mustChangePassword);
  await as(token, 'get', '/admin/help').expect(403); // first their own password
  const own = (await as(token, 'post', '/auth/change-password', { currentPassword: added.temporaryPassword, newPassword: 'ravi-own-1' }).expect(200)).body.token;
  await as(own, 'get', '/admin/help').expect(200);
  await as(own, 'get', '/admin/notices').expect(403);

  await boss('put', `/team/${id}`, { ...body, rights: ['MESSAGES', 'MESSAGES'] }).expect(200);
  await as(own, 'get', '/admin/notices').expect(200); // at once, without signing in again
  await as(own, 'get', '/admin/help').expect(403);
  assert.deepEqual((await lastLog('ADMIN_CHANGED')).details, { name: 'Ravi', rights: ['MESSAGES'] });

  await boss('post', `/team/${id}/status`, { isActive: false }).expect(200);
  await as(own, 'get', '/admin/notices').expect(401);
  await signIn('ravi-own-1').expect(403);
  await boss('post', `/team/${id}/status`, { isActive: true }).expect(200);
  const { temporaryPassword } = (await boss('post', `/team/${id}/reset-password`).expect(200)).body;
  await signIn('ravi-own-1').expect(401);
  await signIn(temporaryPassword).expect(200);
  assert.ok(!JSON.stringify(await lastLog('ADMIN_PASSWORD_RESET')).includes(temporaryPassword));

  for (const [method, path] of [['put', ''], ['post', '/status'], ['post', '/reset-password']]) {
    assert.equal((await boss(method, `/team/${boss.id}${path}`, { ...body, isActive: false }).expect(409)).body.error.code, 'YOURSELF');
  }
  const f = await farmer();
  await boss('post', `/team/${f.id}/reset-password`).expect(404); // farmers are not reached from here
});

test('names and crops of an admin reach the app, and farms can use an added crop', async () => {
  const f = await farmer();
  const lists = async () => (await f.call('get', '/snapshot').expect(200)).body.lists;
  assert.ok((await lists()).some((i) => i.en === 'Urea' && i.mr === 'युरिया' && i.category === 'FERTILIZER'));
  assert.deepEqual((await boss('post', '/lists', { kind: 'PRODUCT', mr: ' ' }).expect(400)).body.error.fields, { mr: 'required', category: 'chooseOne' });
  assert.equal((await boss('post', '/lists', { kind: 'PRODUCT', mr: 'x' }).expect(400)).body.error.fields.category, 'chooseOne');
  assert.equal((await boss('post', '/lists', { kind: 'PRODUCT', category: 'FERTILIZER', mr: 'युरिया' }).expect(409)).body.error.code, 'NAME_TAKEN');

  const name = `टोमॅटो ${newMobile()}`;
  await boss('post', '/lists', { kind: 'CROP', mr: name, hi: 'टमाटर', en: '' }).expect(201);
  const crop = (await lists()).find((i) => i.mr === name);
  assert.deepEqual([crop.kind, crop.hi, crop.en, crop.hiddenAt], ['CROP', 'टमाटर', null, null]);
  const farm = await f.farm('Back field', { crop: crop.id });
  assert.equal(farm.crop, crop.id);
  await f.call('post', '/farms', { name: 'x', crop: crypto.randomUUID() }).expect(404);
  await f.call('post', '/farms', { name: 'x', crop: 'tomato' }).expect(400);

  await boss('put', `/lists/${crop.id}`, { kind: 'PRODUCT', category: 'SEED', mr: name }).expect(400); // a crop stays a crop
  await boss('post', `/lists/${crop.id}/hidden`, { hidden: true }).expect(200);
  assert.ok((await lists()).find((i) => i.id === crop.id).hiddenAt);
  await f.call('put', `/farms/${farm.id}`, { name: 'Back field 2', crop: crop.id }).expect(200); // a hidden crop still works for its farms
  assert.deepEqual((await lastLog('LIST_HIDDEN')).details, { kind: 'CROP', name });
});

test('a farmer is counted once a day, also when many requests come together', async () => {
  const today = new Date(todayIST());
  const count = async () => (await db.usageDay.findUnique({ where: { day: today } }))?.farmers ?? 0;
  const f = await farmer();
  const back = (ms) => db.user.update({ where: { id: f.id }, data: { lastSeenAt: new Date(Date.now() - ms) } });
  // Other test files use the same database, so only this farmer's own share is looked at.
  const mine = async (work) => { const before = await count(); await work(); return (await count()) - before; };
  await back(3 * 86400_000);
  const seen = () => f.call('get', '/auth/me').expect(200);
  const first = await mine(() => Promise.all([seen(), seen(), seen(), seen()]));
  assert.ok(first >= 1);
  const again = await db.user.findUnique({ where: { id: f.id } });
  await seen();
  assert.deepEqual((await db.user.findUnique({ where: { id: f.id } })).lastSeenAt, again.lastSeenAt);

  const { joined, bills, used } = (await boss('get', '/reports').expect(200)).body;
  assert.equal(joined.length, 12);
  assert.equal(joined.at(-1).month, todayIST().slice(0, 7));
  assert.ok(joined.at(-1).n >= 1 && bills.length === 12);
  assert.equal(used.at(-1).day, todayIST());
});

test('downloads open in Excel, cannot run a formula, and are written down', async () => {
  const f = await farmer();
  await db.user.update({ where: { id: f.id }, data: { name: '=HYPERLINK("http://x","y")', village: 'ओझर' } });
  const res = await boss('get', `/reports/farmers.csv?search=${f.mobile}`).expect(200);
  assert.match(res.headers['content-type'], /text\/csv/);
  assert.ok(res.text.startsWith('\uFEFF"Name","Mobile"'));
  const [, row, end] = res.text.split('\r\n');
  assert.ok(row.startsWith(`"'=HYPERLINK(""http://x"",""y"")","${f.mobile}","ओझर"`), row);
  assert.equal(end, '');
  assert.ok(!/password|paise/i.test(res.text));
  assert.deepEqual((await lastLog('DOWNLOADED')).details, { list: 'farmers' });
  await boss('get', '/reports/help.csv').expect(200);
  await boss('get', '/reports/constructor.csv').expect(404);

  const helper = await adminUser(['REPORTS']);
  await helper('get', '/reports/farmers.csv').expect(403); // needs the right to see farmers too
  const both = await adminUser(['REPORTS', 'FARMERS']);
  await both('get', '/reports/farmers.csv?search=nobody-has-this').expect(200);
  await both('get', '/reports/help.csv').expect(403);
});
