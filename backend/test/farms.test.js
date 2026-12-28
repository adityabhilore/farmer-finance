import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { db } from '../src/lib/db.js';
import { farmer, item, rs } from './helpers.js';

after(() => db.$disconnect());

test('one bill for two farms: each farm shows its own cost, the shop keeps one balance', async () => {
  const f = await farmer();
  const [shop, grape, onion] = [await f.shop(), await f.farm('Grapes', { areaAcres: 2 }), await f.farm('Onion', { crop: 'onion' })];
  const bill = await f.bill(shop.id, 0, {
    items: [
      item(300, { quantity: 6, shares: [{ farmId: grape.id, quantity: 4 }, { farmId: onion.id, quantity: 2 }] }),
      item(500, { productName: 'Pipe', isShared: true }),
      item(100, { productName: 'Rope' }),
    ],
    payment: { amountPaise: rs(1000), method: 'CASH', paidOn: '2026-01-10' },
  });
  assert.equal(bill.totalPaise, rs(2400));
  assert.equal(bill.items[0].shares.length, 2);
  const g = (await f.call('get', `/farms/${grape.id}?year=2026&month=1`).expect(200)).body;
  assert.deepEqual([g.report.spentPaise, g.report.perAcrePaise, g.farm.areaAcres], [rs(1200), rs(600), 2]);
  assert.equal((await f.call('get', `/farms/${grape.id}?year=2025`)).body.report.spentPaise, 0);
  const { report } = (await f.call('get', '/reports/yearly?year=2026')).body;
  assert.deepEqual(report.byFarm.map((r) => [r.label, r.amountPaise]), [['Grapes', rs(1200)], ['Onion', rs(600)], ['SHARED', rs(500)], ['NO_FARM', rs(100)]]);
  assert.equal((await f.call('get', '/dashboard')).body.dashboard.remainingPaise, rs(1400));
});

test('choosing farms for an old bill needs no reason, changes no money, and is safe to send twice', async () => {
  const f = await farmer();
  const [shop, grape, onion] = [await f.shop(), await f.farm(), await f.farm('Onion')];
  const bill = await f.bill(shop.id, 0, { items: [item(99.99, { pricePaise: 9999 }), item(50, { quantity: 3 })] });
  const send = (items, operationId) => f.call('put', `/purchases/${bill.id}/farms`, { items, operationId });
  await send([{ shares: [] }]).expect(400);
  await send([{ isShared: true }, { shares: [{ farmId: grape.id, quantity: 2 }] }]).expect(400);
  const operationId = randomUUID();
  const choice = [{ shares: [{ farmId: grape.id, quantity: 0.5 }, { farmId: onion.id, quantity: 0.5 }] }, { shares: [{ farmId: grape.id, quantity: 3 }] }];
  await send(choice, operationId).expect(200);
  await send(choice, operationId).expect(200);
  const { purchase, history } = (await f.call('get', `/purchases/${bill.id}`)).body;
  assert.deepEqual([purchase.totalPaise, purchase.originalTotalPaise], [bill.totalPaise, bill.totalPaise]);
  assert.equal(history.filter((h) => h.action === 'FARMS_CHANGED').length, 1);
  const spent = Object.fromEntries((await f.call('get', '/farms')).body.farms.map((x) => [x.name, x.spentPaise]));
  assert.equal(spent.Grapes + spent.Onion, bill.totalPaise);
  // A correction keeps the farms it is sent with.
  const fix = { reason: 'Price', shopId: shop.id, purchaseDate: '2026-01-10', items: [item(10, { shares: [{ farmId: onion.id, quantity: 1 }] })] };
  assert.equal((await f.call('put', `/purchases/${bill.id}`, fix).expect(200)).body.purchase.items[0].shares[0].farmId, onion.id);
  await f.call('post', `/purchases/${bill.id}/void`, { reason: 'x' }).expect(200);
  await send([{ isShared: true }]).expect(409);
});

test('farms are private, can be edited, hidden and shown again', async () => {
  const [a, b] = [await farmer(), await farmer()];
  const farm = await a.farm();
  const shop = await b.shop();
  const shares = [{ farmId: farm.id, quantity: 1 }];
  await b.call('get', `/farms/${farm.id}`).expect(404);
  await b.call('put', `/farms/${farm.id}`, { name: 'x', crop: 'onion' }).expect(404);
  await b.call('post', `/farms/${farm.id}/archive`).expect(404);
  await b.call('post', '/purchases', { shopId: shop.id, purchaseDate: '2026-01-10', items: [item(1, { shares })] }).expect(404);
  const bill = await b.bill(shop.id, 10);
  await b.call('put', `/purchases/${bill.id}/farms`, { items: [{ shares }] }).expect(404);
  await a.call('post', '/farms', { id: farm.id, name: 'Grapes', crop: 'grape' }).expect(200);
  await b.call('post', '/farms', { id: farm.id, name: 'Grapes', crop: 'grape' }).expect(409);
  assert.equal((await a.call('put', `/farms/${farm.id}`, { name: 'River side', crop: 'other', areaAcres: 1.5 }).expect(200)).body.farm.areaAcres, 1.5);
  assert.ok((await a.call('post', `/farms/${farm.id}/archive`).expect(200)).body.farm.archivedAt);
  assert.equal((await a.call('post', `/farms/${farm.id}/restore`).expect(200)).body.farm.archivedAt, null);
  assert.equal((await a.call('get', '/snapshot')).body.farms[0].name, 'River side');
  assert.deepEqual((await b.call('get', '/snapshot')).body.farms, []);
});

test('a payment can say which farm it was for, and only that farm is paid', async () => {
  const [f, stranger] = [await farmer(), await farmer()];
  const [shop, grape, onion, theirs] = [await f.shop(), await f.farm(), await f.farm('Onion'), await stranger.farm()];
  const items = [item(300, { shares: [{ farmId: grape.id, quantity: 1 }] }), item(600, { shares: [{ farmId: onion.id, quantity: 1 }] }), item(100, { isShared: true })];
  const bill = await f.bill(shop.id, 0, { items, payment: { amountPaise: rs(300), method: 'CASH', paidOn: '2026-01-10', forFarms: [grape.id] } });
  const left = async () => Object.fromEntries((await f.call('get', '/farms')).body.farms.map((x) => [x.name, x.leftPaise]));
  assert.deepEqual(await left(), { Grapes: 0, Onion: rs(600) });

  await f.pay(bill.id, 10, { forFarms: [theirs.id] }).expect(404);
  await f.pay(bill.id, 10, { forFarms: ['x'] }).expect(400);
  const { payment } = (await f.pay(bill.id, 200).expect(201)).body; // an older app does not send forFarms
  assert.deepEqual(payment.forFarms, []);
  assert.deepEqual(await left(), { Grapes: 0, Onion: rs(600) });
  assert.deepEqual((await f.call('get', `/farms/${onion.id}`)).body.report.unclearBills, [bill.id]);

  const operationId = randomUUID();
  const choose = (forFarms, by = f) => by.call('put', `/payments/${payment.id}/farms`, { forFarms, operationId });
  await choose([theirs.id]).expect(404);
  await choose([], stranger).expect(404);
  await choose([onion.id, 'SHARED', onion.id]).expect(200);
  assert.deepEqual((await choose([grape.id]).expect(200)).body.payment.forFarms, [onion.id, 'SHARED']); // sent twice: the first counts
  const [bought] = (await f.call('get', '/snapshot')).body.purchases;
  assert.equal(bought.totalPaise, rs(1000));
  assert.equal((await f.call('get', '/dashboard')).body.dashboard.remainingPaise, rs(500)); // the shop's balance is the same as before
  assert.equal((await left()).Onion, rs(400)); // onion was chosen first, so it gets everything it can
  await f.call('put', `/payments/${payment.id}/farms`, { forFarms: ['SHARED', onion.id] }).expect(200);
  assert.equal((await left()).Onion, rs(500)); // now ₹100 for all farms first, and what is extra for onion
  assert.equal((await f.call('get', `/purchases/${bill.id}`)).body.history.filter((h) => h.entity === 'PAYMENT' && h.action === 'FARMS_CHANGED').length, 2);

  await f.call('post', `/payments/${payment.id}/void`, { reason: 'x' }).expect(200);
  await f.call('put', `/payments/${payment.id}/farms`, { forFarms: [] }).expect(409);
  assert.equal((await left()).Onion, rs(600));
});
