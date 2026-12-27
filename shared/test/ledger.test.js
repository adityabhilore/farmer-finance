import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toPaise, formatRupees, lineAmount, dashboard, shopSummaries, withBalances,
  monthlyReport, yearlyReport, explainDifference,
} from '../src/index.js';

const rs = (n) => n * 100;
const bill = (id, shopId, purchaseDate, rupees, extra = {}) => ({
  id, shopId, purchaseDate, totalPaise: rs(rupees),
  items: [{ productName: 'Urea', category: 'FERTILIZER', amountPaise: rs(rupees) }], ...extra,
});
const pay = (id, purchaseId, paidOn, rupees, extra = {}) => ({
  id, purchaseId, paidOn, amountPaise: rs(rupees), method: 'CASH', ...extra,
});

test('money: parsing, Indian grouping and line totals', () => {
  assert.equal(toPaise('1,250.50'), 125050);
  assert.equal(toPaise('₹ 5000'), 500000);
  assert.equal(toPaise('0.1'), 10);
  for (const bad of ['', 'abc', '-5', '1.234', null, '1e5']) assert.equal(toPaise(bad), null);
  assert.equal(formatRupees(12345678), '₹1,23,456.78');
  assert.equal(formatRupees(rs(10000000)), '₹1,00,00,000');
  assert.equal(formatRupees(-rs(500)), '-₹500');
  assert.equal(formatRupees(0), '₹0');
  assert.equal(lineAmount(2.5, 26650), 66625);
  assert.equal(lineAmount(0.1, 30), 3);
});

test('spec 5.5: a ₹10,000 bill with payments of 2,000 + 3,000 + 1,000 leaves ₹4,000', () => {
  const [b] = withBalances(
    [bill('b', 's', '2026-01-01', 10000)],
    [pay('1', 'b', '2026-01-02', 2000), pay('2', 'b', '2026-02-02', 3000), pay('3', 'b', '2026-03-02', 1000)],
  );
  assert.equal(b.paidPaise, rs(6000));
  assert.equal(b.remainingPaise, rs(4000));
  assert.equal(b.status, 'PARTIAL');
});

test('spec 5.6: shop-wise and total outstanding', () => {
  const shops = ['A', 'B', 'C'].map((id) => ({ id, name: id }));
  const bills = [bill('a', 'A', '2026-01-01', 30000), bill('b', 'B', '2026-01-01', 15000), bill('c', 'C', '2026-01-01', 20000)];
  const pays = [pay('1', 'a', '2026-01-05', 20000), pay('2', 'b', '2026-01-05', 15000), pay('3', 'c', '2026-01-05', 12000)];
  const s = Object.fromEntries(shopSummaries(shops, bills, pays).map((x) => [x.id, x.remainingPaise]));
  assert.deepEqual(s, { A: rs(10000), C: rs(8000), B: 0 });
  const d = dashboard(shops, bills, pays);
  assert.equal(d.remainingPaise, rs(18000));
  assert.deepEqual([d.paidBills, d.partialBills, d.unpaidBills, d.shopCount], [1, 2, 0, 3]);
});

test('cancelled bills and payments do not count', () => {
  const bills = [bill('a', 'A', '2026-01-01', 1000), bill('x', 'A', '2026-01-01', 9999, { voidedAt: 'x' })];
  const pays = [pay('1', 'a', '2026-01-02', 400), pay('2', 'a', '2026-01-02', 300, { voidedAt: 'x' })];
  assert.equal(dashboard([], bills, pays).remainingPaise, rs(600));
});

test('spec 5.8: a purchase and its later payment are not two expenses', () => {
  const shops = [{ id: 'A', name: 'A' }];
  const bills = [bill('a', 'A', '2026-01-31', 8000), bill('b', 'A', '2026-02-10', 2000)];
  const pays = [pay('1', 'a', '2026-01-31', 1000), pay('2', 'a', '2026-02-15', 5000)];
  const jan = monthlyReport(2026, 1, shops, bills, pays);
  assert.deepEqual([jan.purchasedPaise, jan.paidPaise, jan.newOutstandingPaise, jan.closingOutstandingPaise], [8000, 1000, 7000, 7000].map(rs));
  const feb = monthlyReport(2026, 2, shops, bills, pays);
  assert.deepEqual([feb.purchasedPaise, feb.paidPaise, feb.newOutstandingPaise, feb.closingOutstandingPaise], [2000, 5000, 2000, 4000].map(rs));
  const year = yearlyReport(2026, shops, bills, pays);
  assert.equal(year.purchasedPaise, rs(10000));
  assert.equal(year.closingOutstandingPaise, rs(4000));
  assert.equal(year.months.reduce((t, m) => t + m.purchasedPaise, 0), year.purchasedPaise);
  assert.equal(yearlyReport(2027, shops, bills, pays).closingOutstandingPaise, rs(4000));
  assert.equal(yearlyReport(2025, shops, bills, pays).closingOutstandingPaise, 0);
});

test('spec 3: shop says 25,000, farmer has 20,000 → points at the missed 5,000 payment', () => {
  const bills = [bill('a', 'A', '2026-01-01', 50000)];
  const pays = [pay('1', 'a', '2026-02-01', 25000), pay('2', 'a', '2026-03-01', 5000)];
  const r = explainDifference('A', rs(25000), bills, pays);
  assert.equal(r.myBalancePaise, rs(20000));
  assert.equal(r.differencePaise, rs(5000));
  assert.deepEqual(r.suspects.map((s) => [s.reason, s.payment?.id]), [['PAYMENT_MISSED_BY_SHOP', '2']]);
  assert.equal(explainDifference('A', rs(20000), bills, pays).suspects.length, 0);
});
