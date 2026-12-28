import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { db, pool } from '../src/lib/db.js';
import { takeTurns } from '../src/lib/turns.js';
import { farmer, item, rs } from './helpers.js';

after(() => db.$disconnect());

test('bill of several products is totalled by the server, with money paid at the counter kept as a payment', async () => {
  const f = await farmer();
  const shop = await f.shop();
  const bill = await f.bill(shop.id, 0, {
    items: [item(266.5, { quantity: 6 }), item(1800, { quantity: 2.5, unit: 'KG', category: 'SEED' })],
    payment: { amountPaise: rs(1000), method: 'UPI', paidOn: '2026-01-10' },
  });
  assert.equal(bill.totalPaise, rs(1599 + 4500));
  const { body } = await f.call('get', `/purchases/${bill.id}`).expect(200);
  assert.equal(body.purchase.status, 'PARTIAL');
  assert.equal(body.purchase.remainingPaise, rs(5099));
  assert.equal(body.purchase.payments[0].method, 'UPI');
  assert.deepEqual(body.history.map((h) => `${h.entity} ${h.action}`), ['PURCHASE CREATED', 'PAYMENT CREATED']);
});

test('payments: running balance, no overpaying, sensible dates', async () => {
  const f = await farmer();
  const shop = await f.shop();
  const bill = await f.bill(shop.id, 10000);
  for (const amount of [2000, 3000, 1000]) await f.pay(bill.id, amount).expect(201);
  assert.equal((await f.call('get', `/purchases/${bill.id}`)).body.purchase.remainingPaise, rs(4000));
  const over = await f.pay(bill.id, 4001).expect(409);
  assert.equal(over.body.error.fields.amountPaise, 'moreThanDue');
  await f.pay(bill.id, 10, { paidOn: '2026-01-09' }).expect(400);
  await f.pay(bill.id, 10, { paidOn: '2099-01-01' }).expect(400);
  await f.pay(bill.id, 4000).expect(201);
  assert.equal((await f.call('get', '/purchases?status=paid')).body.purchases.length, 1);
  assert.equal((await f.call('get', '/purchases?status=pending')).body.purchases.length, 0);
});

test('two payments arriving together cannot overpay a bill', async () => {
  const f = await farmer();
  const bill = await f.bill((await f.shop()).id, 1000);
  const codes = (await Promise.all([1, 2, 3, 4].map(() => f.pay(bill.id, 700)))).map((r) => r.status).sort();
  assert.deepEqual(codes, [201, 409, 409, 409]);
});

test('an entry sent twice by a phone with a weak signal is saved once', async () => {
  const f = await farmer();
  const shopId = randomUUID();
  await f.call('post', '/shops', { id: shopId, name: 'S' }).expect(201);
  await f.call('post', '/shops', { id: shopId, name: 'S' }).expect(200);
  const id = randomUUID();
  await f.bill(shopId, 500, { id });
  await f.call('post', '/purchases', { id, shopId, purchaseDate: '2026-01-10', items: [item(500)] }).expect(200);
  const payId = randomUUID();
  await f.pay(id, 500, { id: payId }).expect(201);
  await f.pay(id, 500, { id: payId }).expect(200);
  const operationId = randomUUID();
  const { body } = await f.call('get', '/dashboard');
  assert.deepEqual([body.dashboard.purchasedPaise, body.dashboard.paidPaise], [rs(500), rs(500)]);
  const fix = { operationId, reason: 'Wrong price', shopId, purchaseDate: '2026-01-10', items: [item(600)] };
  await f.call('put', `/purchases/${id}`, fix).expect(200);
  await f.call('put', `/purchases/${id}`, fix).expect(200);
  const history = (await f.call('get', `/purchases/${id}`)).body.history;
  assert.equal(history.filter((h) => h.action === 'CORRECTED').length, 1);
});

test('the same entry arriving three times at the same moment is saved once, and every copy hears that it is saved', async () => {
  const f = await farmer();
  const three = async (path, body) => {
    const answers = await Promise.all([1, 2, 3].map(() => f.call('post', path, body)));
    assert.deepEqual(answers.map((a) => a.status).sort(), [200, 200, 201], path);
  };
  const [shopId, farmId, billId] = [randomUUID(), randomUUID(), randomUUID()];
  await three('/shops', { id: shopId, name: 'Shop A' });
  await three('/farms', { id: farmId, name: 'Grapes', crop: 'grape' });
  await three('/purchases', {
    id: billId, shopId, purchaseDate: '2026-01-10', items: [item(500)],
    payment: { id: randomUUID(), amountPaise: rs(100), method: 'CASH', paidOn: '2026-01-10' },
  });
  await three('/payments', { id: randomUUID(), purchaseId: billId, amountPaise: rs(50), method: 'CASH', paidOn: '2026-01-11' });
  const { body } = await f.call('get', '/snapshot').expect(200);
  assert.deepEqual([body.shops.length, body.farms.length, body.purchases.length, body.payments.length], [1, 1, 1, 2]);
});

test('heavy work is done a few at a time, a failure frees its place, and a phone that left is skipped', async () => {
  const inTurn = takeTurns(2);
  let now = 0; let most = 0; const done = [];
  const work = inTurn(async (req) => {
    most = Math.max(most, (now += 1));
    await new Promise((r) => setTimeout(r, 5));
    now -= 1;
    if (req.fails) throw new Error('no');
    done.push(req.n);
  });
  const asks = [1, 2, 3, 4, 5, 6].map((n) => ({ n, fails: n === 2, socket: { destroyed: n === 4 } }));
  const results = await Promise.allSettled(asks.map((req) => work(req)));
  assert.equal(results.filter((r) => r.status === 'rejected').length, 1);
  assert.deepEqual([most, done.sort()], [2, [1, 3, 5, 6]]);
});

test('a broken database connection does not stop the server', async () => {
  const f = await farmer();
  const client = await pool.connect();
  client.emit('error', new Error('cut by the test')); // without a listener this would end the program
  client.release(true);
  await f.call('get', '/snapshot').expect(200);
});

test('corrections keep the first total and need a reason; cancelling is traceable', async () => {
  const f = await farmer();
  const shop = await f.shop();
  const bill = await f.bill(shop.id, 5000);
  const pay = (await f.pay(bill.id, 3000).expect(201)).body.payment;
  const fix = (rupees, extra) => f.call('put', `/purchases/${bill.id}`, { shopId: shop.id, purchaseDate: '2026-01-10', items: [item(rupees)], ...extra });
  await fix(4500).expect(400);
  await fix(2999, { reason: 'x' }).expect(409);
  const fixed = (await fix(4500, { reason: 'Shop gave a discount' }).expect(200)).body.purchase;
  assert.deepEqual([fixed.originalTotalPaise, fixed.totalPaise], [rs(5000), rs(4500)]);
  await f.call('post', `/purchases/${bill.id}/void`, { reason: 'Duplicate' }).expect(409);
  await f.call('post', `/payments/${pay.id}/void`, { reason: 'Typed twice' }).expect(200);
  await f.call('post', `/purchases/${bill.id}/void`, { reason: 'Duplicate' }).expect(200);
  await f.pay(bill.id, 10).expect(409);
  const { body } = await f.call('get', `/purchases/${bill.id}`);
  assert.deepEqual(body.history.map((h) => h.action), ['CREATED', 'CREATED', 'CORRECTED', 'CANCELLED', 'CANCELLED']);
  assert.equal(body.history[2].before.totalPaise, rs(5000));
  assert.equal((await f.call('get', '/dashboard')).body.dashboard.billCount, 0);
});

test('shops with dues cannot be hidden; reports split purchases from payments', async () => {
  const f = await farmer();
  const shop = await f.shop('Balaji Agro');
  const bill = await f.bill(shop.id, 8000);
  await f.call('post', `/shops/${shop.id}/archive`).expect(409);
  await f.pay(bill.id, 8000).expect(201);
  const jan = (await f.call('get', '/reports/monthly?year=2026&month=1')).body.report;
  assert.deepEqual([jan.purchasedPaise, jan.paidPaise, jan.closingOutstandingPaise], [rs(8000), 0, rs(8000)]);
  const feb = (await f.call('get', '/reports/monthly?year=2026&month=2')).body.report;
  assert.deepEqual([feb.purchasedPaise, feb.paidPaise, feb.closingOutstandingPaise], [0, rs(8000), 0]);
  const year = (await f.call('get', '/reports/yearly?year=2026')).body.report;
  assert.equal(year.byShop[0].label, 'Balaji Agro');
  assert.equal(year.purchasedPaise, rs(8000));
  await f.call('get', '/reports/monthly?month=13').expect(400);
  await f.call('post', `/shops/${shop.id}/archive`).expect(200);
});

