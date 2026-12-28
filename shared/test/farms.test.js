import test from 'node:test';
import assert from 'node:assert/strict';
import {
  billsWithoutFarm, check, farmParts, payInOrder, farmReport, farmSchema, itemSchema, NO_FARM, SHARED, splitAmount, withBalances, yearlyReport,
} from '../src/index.js';

const GRAPE = '00000000-0000-4000-8000-000000000001';
const ONION = '00000000-0000-4000-8000-000000000002';
const farms = [{ id: GRAPE, name: 'Grapes', crop: 'grape', areaAcres: 2 }, { id: ONION, name: 'Onion', crop: 'onion', areaAcres: null }];
const item = (productName, rupees, quantity, extra) => ({ productName, category: 'FERTILIZER', unit: 'BAG', quantity, amountPaise: rupees * 100, ...extra });
const bills = [
  { id: 'b1', shopId: 's', purchaseDate: '2026-06-10', totalPaise: 460000, items: [
    item('Urea', 1600, 6, { shares: [{ farmId: ONION, quantity: 2 }, { farmId: GRAPE, quantity: 4 }] }),
    item('Seed', 3000, 1, { shares: [{ farmId: ONION, quantity: 1 }] }),
  ] },
  { id: 'b2', shopId: 's', purchaseDate: '2025-01-05', totalPaise: 90000, items: [item('Pipe', 500, 1, { isShared: true }), item('Old', 400, 1)] },
  { id: 'b3', shopId: 's', purchaseDate: '2026-07-01', totalPaise: 100, voidedAt: 'x', items: [item('Urea', 1, 1, { shares: [{ farmId: GRAPE, quantity: 1 }] })] },
];

test('a shared product is divided by quantity and never gains or loses a paisa', () => {
  assert.deepEqual(splitAmount(bills[0].items[0]).map((s) => [s.key, s.amountPaise]), [[GRAPE, 106667], [ONION, 53333]]);
  for (let paise = 1; paise < 400; paise++) {
    const parts = splitAmount({ amountPaise: paise, quantity: 1, shares: [{ farmId: 'a', quantity: 0.333 }, { farmId: 'b', quantity: 0.333 }, { farmId: 'c', quantity: 0.334 }] });
    assert.equal(parts.reduce((t, p) => t + p.amountPaise, 0), paise);
    assert.ok(parts.every((p) => p.amountPaise >= 0));
  }
});

test('farm report: spending, cost per acre, and cancelled bills left out', () => {
  const grape = farmReport(farms[0], '', bills);
  assert.equal(grape.spentPaise, 106667);
  assert.equal(grape.perAcrePaise, 53334);
  assert.equal(grape.months[5].spentPaise, 106667);
  assert.deepEqual(grape.entries.map((e) => [e.productName, e.quantity]), [['Urea', 4]]);
  assert.equal(farmReport(farms[1], '2026-06', bills).spentPaise, 353333);
  assert.equal(farmReport(farms[1], '2026', bills).perAcrePaise, null);
  assert.equal(farmReport(farms[1], '2025', bills).spentPaise, 0);
});

test('farms, shared and not chosen add up to everything bought', () => {
  const y26 = yearlyReport(2026, [], bills, [], farms);
  assert.deepEqual(y26.byFarm.map((f) => [f.label, f.amountPaise]), [['Onion', 353333], ['Grapes', 106667]]);
  assert.equal(y26.byFarm.reduce((t, f) => t + f.amountPaise, 0), y26.purchasedPaise);
  assert.deepEqual(yearlyReport(2025, [], bills, [], farms).byFarm.map((f) => f.key), [SHARED, NO_FARM]);
  assert.deepEqual(billsWithoutFarm(bills).map((b) => b.id), ['b2']);
});

test('input rules for farms and splits', () => {
  const base = { productName: 'Urea', category: 'FERTILIZER', quantity: 6, unit: 'BAG', pricePaise: 100 };
  const share = (farmId, quantity) => ({ farmId, quantity });
  const errorOf = (extra) => check(itemSchema, { ...base, ...extra }).errors?.shares;
  assert.equal(errorOf({}), undefined);
  assert.equal(errorOf({ shares: [share(GRAPE, 4), share(ONION, 2)] }), undefined);
  assert.equal(errorOf({ quantity: 0.3, shares: [share(GRAPE, 0.1), share(ONION, 0.2)] }), undefined);
  assert.equal(errorOf({ shares: [share(GRAPE, 4), share(ONION, 1)] }), 'splitMismatch');
  assert.equal(errorOf({ shares: [share(GRAPE, 3), share(GRAPE, 3)] }), 'splitMismatch');
  assert.equal(errorOf({ isShared: true, shares: [share(GRAPE, 6)] }), 'splitMismatch');
  assert.equal(check(farmSchema, { name: 'Tomato', crop: 'other', areaAcres: 1.25 }).errors, null);
  assert.deepEqual(check(farmSchema, { name: ' ', crop: 'x', areaAcres: 0 }).errors, { name: 'required', crop: 'required', areaAcres: 'badArea' });
});

const threeFarms = (payments, extra) => withBalances([{ id: 'b', shopId: 's', purchaseDate: '2026-06-01', totalPaise: 100000, ...extra, items: [
  item('A', 200, 1, { shares: [{ farmId: GRAPE, quantity: 1 }] }), item('B', 100, 1, { shares: [{ farmId: GRAPE, quantity: 1 }] }),
  item('C', 600, 1, { shares: [{ farmId: ONION, quantity: 1 }] }), item('D', 100, 1, { isShared: true }),
] }], payments.map(([rupees, forFarms], i) => ({ id: `p${i}`, purchaseId: 'b', amountPaise: Math.round(rupees * 100), paidOn: '2026-06-02', forFarms })))[0];
const left = (payments) => { const { parts, openPaise } = farmParts(threeFarms(payments)); return [...parts.map((p) => p.leftPaise / 100), openPaise / 100]; };

test('a payment for a farm pays only that farm, and money without a farm is never guessed', () => {
  assert.deepEqual(left([]), [300, 600, 100, 0]);
  assert.deepEqual(left([[300, [GRAPE]]]), [0, 600, 100, 0]);
  assert.deepEqual(left([[250, []], [100, [GRAPE]]]), [200, 600, 100, 250]);
  assert.deepEqual(left([[250, undefined]]), [300, 600, 100, 250]); // saved before farms could be chosen
  assert.deepEqual(left([[450, [GRAPE, ONION]]]), [0, 450, 100, 0]); // the first one is paid first
  assert.deepEqual(left([[450, [ONION, GRAPE]]]), [300, 150, 100, 0]);
  assert.deepEqual(left([[500, [GRAPE, ONION]], [300, [GRAPE]]]), [0, 100, 100, 0]); // the second one could only be for grapes
  assert.deepEqual(left([[300, [GRAPE]], [100, [SHARED]], [50, []]]), [0, 550, 0, 0]); // only onion is left, so it was for onion
  assert.deepEqual(left([[400, [GRAPE]]]), [0, 600, 100, 100]); // more than this farm owed
  assert.deepEqual(left([[400, []], [600, [ONION]]]), [0, 0, 0, 0]); // the whole bill is paid
});

test('money over goes to the next farm the farmer chose', () => {
  const parts = [{ key: GRAPE, leftPaise: 300000 }, { key: ONION, leftPaise: 72000 }];
  const three = [...parts, { key: SHARED, leftPaise: 50000 }];
  const pay = (list, keys, paise) => { const r = payInOrder(list, keys, paise); return [r.used.map((u) => [u.key, u.amountPaise]), r.extraPaise]; };
  assert.deepEqual(pay(parts, [ONION], 100000), [[[ONION, 72000], [GRAPE, 28000]], 0]); // only grapes is left
  assert.deepEqual(pay(parts, [GRAPE, ONION], 100000), [[[GRAPE, 100000]], 0]);
  assert.deepEqual(pay(three, [ONION], 100000), [[[ONION, 72000]], 28000]); // the farmer must say
  assert.deepEqual(pay(three, [ONION, SHARED], 100000), [[[ONION, 72000], [SHARED, 28000]], 0]);
  assert.deepEqual(pay(three, [ONION, SHARED], 130000), [[[ONION, 72000], [SHARED, 50000], [GRAPE, 8000]], 0]);
  assert.deepEqual(pay(parts, [], 100000), [[], 100000]);
  assert.deepEqual([...farmParts(threeFarms([[650, [ONION, GRAPE]], [10, []]])).given], [['p0', [{ key: ONION, amountPaise: 60000 }, { key: GRAPE, amountPaise: 5000 }]]]);
});

test('farm parts add up to the bill for any payments', () => {
  const keys = [GRAPE, ONION, SHARED, NO_FARM];
  for (let i = 0; i < 2000; i++) {
    let rest = 100000;
    const payments = Array.from({ length: i % 6 }, () => { const paise = Math.floor(Math.random() * rest); rest -= paise; return [paise / 100, keys.filter(() => Math.random() < 0.4)]; });
    const bill = threeFarms(payments);
    const { parts, openPaise } = farmParts(bill);
    assert.ok(parts.every((p) => Number.isInteger(p.leftPaise) && p.leftPaise >= 0 && p.paidPaise + p.leftPaise === p.costPaise) && openPaise >= 0);
    assert.equal(parts.reduce((t, p) => t + p.leftPaise, 0) - openPaise, bill.remainingPaise);
  }
});

test('farm report says what is paid, and which bills are not clear', () => {
  const pay = (id, purchaseId, rupees, forFarms) => ({ id, purchaseId, amountPaise: rupees * 100, paidOn: '2026-06-10', forFarms });
  const onion = (payments) => { const r = farmReport(farms[1], '', bills, payments); return [r.paidPaise, r.leftPaise, r.unclearBills, r.entries.map((e) => e.status)]; };
  assert.deepEqual(onion([]), [0, 353333, [], ['UNPAID', 'UNPAID']]);
  assert.deepEqual(onion([pay('p', 'b1', 1000, [ONION])]), [100000, 253333, [], ['PARTIAL', 'PARTIAL']]);
  assert.deepEqual(onion([pay('p', 'b1', 1000, [])]), [0, 353333, ['b1'], ['UNPAID', 'UNPAID']]);
  assert.deepEqual(onion([pay('p', 'b1', 4600, [])]), [353333, 0, [], ['PAID', 'PAID']]);
});
