// The one place where balances and reports are worked out.
// The farmer app (offline) and the API both use this file, so they cannot disagree.
//
// Record shapes (dates are 'YYYY-MM-DD' strings, money is integer paise):
//   shop:     { id, name, archivedAt? }
//   purchase: { id, shopId, purchaseDate, totalPaise, items: [{ productName, category, amountPaise }], voidedAt? }
//             items may also have shares: [{ farmId, quantity }] and isShared
//   farm:     { id, name, crop, areaAcres }
//   payment:  { id, purchaseId, amountPaise, paidOn, method, voidedAt? }
//             forFarms says which farms' part of the bill was paid, the first one first: farm ids, SHARED or NO_FARM.
//             Empty: the farmer has not said.

const live = (rows) => rows.filter((r) => !r.voidedAt);
const sum = (rows, pick) => rows.reduce((total, row) => total + pick(row), 0);

export function billStatus(totalPaise, paidPaise) {
  if (paidPaise >= totalPaise) return 'PAID';
  return paidPaise > 0 ? 'PARTIAL' : 'UNPAID';
}

/** Adds paidPaise, remainingPaise, status and payments to every purchase that is not cancelled. */
export function withBalances(purchases, payments) {
  const byBill = new Map();
  for (const p of live(payments)) {
    if (!byBill.has(p.purchaseId)) byBill.set(p.purchaseId, []);
    byBill.get(p.purchaseId).push(p);
  }
  return live(purchases).map((bill) => {
    const own = (byBill.get(bill.id) ?? []).slice().sort((a, b) => a.paidOn.localeCompare(b.paidOn));
    const paidPaise = sum(own, (p) => p.amountPaise);
    return {
      ...bill,
      payments: own,
      paidPaise,
      remainingPaise: bill.totalPaise - paidPaise,
      status: billStatus(bill.totalPaise, paidPaise),
    };
  });
}

function totals(bills) {
  const purchasedPaise = sum(bills, (b) => b.totalPaise);
  const paidPaise = sum(bills, (b) => b.paidPaise);
  return { purchasedPaise, paidPaise, remainingPaise: purchasedPaise - paidPaise, billCount: bills.length };
}

export function shopSummaries(shops, purchases, payments) {
  const bills = withBalances(purchases, payments);
  return shops
    .map((shop) => {
      const own = bills.filter((b) => b.shopId === shop.id);
      return { ...shop, ...totals(own), unpaidBillCount: own.filter((b) => b.status !== 'PAID').length };
    })
    .sort((a, b) => b.remainingPaise - a.remainingPaise || a.name.localeCompare(b.name));
}

export function dashboard(shops, purchases, payments) {
  const bills = withBalances(purchases, payments);
  const count = (status) => bills.filter((b) => b.status === status).length;
  return {
    ...totals(bills),
    shopCount: shops.filter((s) => !s.archivedAt).length,
    paidBills: count('PAID'),
    partialBills: count('PARTIAL'),
    unpaidBills: count('UNPAID'),
  };
}

export const SHARED = 'SHARED'; // used on every farm together
export const NO_FARM = 'NO_FARM'; // the farmer has not said which farm

/** Divides one product's cost between farms. The parts always add up to the exact amount. */
export function splitAmount(item) {
  const shares = (item.shares ?? []).slice().sort((a, b) => a.farmId.localeCompare(b.farmId));
  if (!shares.length) return [{ key: item.isShared ? SHARED : NO_FARM, amountPaise: item.amountPaise, quantity: item.quantity }];
  const whole = sum(shares, (s) => s.quantity);
  let quantity = 0;
  let given = 0;
  return shares.map((s) => {
    quantity += s.quantity;
    const upTo = Math.round((item.amountPaise * quantity) / whole);
    const amountPaise = upTo - given;
    given = upTo;
    return { key: s.farmId, amountPaise, quantity: s.quantity };
  });
}

/**
 * Money for chosen farms: the first one in `keys` is paid first, what is over goes to the next.
 * When money is still over and only one other farm owes something, it is for that farm.
 * { used: [{ key, amountPaise }], extraPaise }: extraPaise needs a choice by the farmer.
 */
export function payInOrder(parts, keys, paise) {
  const used = [];
  let extraPaise = paise;
  const pay = (part) => {
    const amountPaise = Math.min(extraPaise, part?.leftPaise ?? 0);
    if (!amountPaise) return;
    used.push({ key: part.key, amountPaise });
    extraPaise -= amountPaise;
  };
  for (const key of keys) pay(parts.find((p) => p.key === key));
  const others = parts.filter((p) => p.leftPaise && !keys.includes(p.key));
  if (keys.length && others.length === 1) pay(others[0]);
  return { used, extraPaise };
}

/**
 * What each farm's products cost on one bill of withBalances, and how much of that is paid:
 * { parts: [{ key, costPaise, paidPaise, leftPaise }], openPaise, given }.
 * openPaise was paid without saying for which farm. It is never guessed, only used up when no doubt is left.
 * The parts always add up to the bill: all leftPaise together, less openPaise, is what the bill still owes.
 * given is a Map from payment id to [{ key, amountPaise }], for payments that name their farms.
 */
export function farmParts({ items, payments }) {
  const byKey = new Map();
  for (const { key, amountPaise } of items.flatMap(splitAmount)) byKey.set(key, (byKey.get(key) ?? 0) + amountPaise);
  const parts = [...byKey].map(([key, costPaise]) => ({ key, costPaise, paidPaise: 0, leftPaise: costPaise }));
  function give(paise, list) {
    let rest = paise;
    const used = [];
    for (const part of list) {
      const amountPaise = Math.min(rest, part.leftPaise);
      if (!amountPaise) continue;
      part.paidPaise += amountPaise;
      part.leftPaise -= amountPaise;
      rest -= amountPaise;
      used.push({ key: part.key, amountPaise });
    }
    return { rest, used };
  }
  const given = new Map();
  let openPaise = 0;
  // A payment that can go to one farm only comes before one that can also go to another.
  const byChoice = payments.map((p) => ({ ...p, forFarms: p.forFarms ?? [] })).sort((a, b) => a.forFarms.length - b.forFarms.length);
  for (const p of byChoice) {
    const { rest, used } = give(p.amountPaise, p.forFarms.map((key) => parts.find((part) => part.key === key)).filter(Boolean));
    openPaise += rest;
    if (used.length) given.set(p.id, used);
  }
  const owing = parts.filter((part) => part.leftPaise);
  if (owing.length === 1 || openPaise >= sum(owing, (part) => part.leftPaise)) openPaise = give(openPaise, owing).rest;
  return { parts, openPaise, given };
}

function groupSpend(entries) {
  const map = new Map();
  for (const { key, label, amountPaise } of entries) {
    const row = map.get(key) ?? { key, label, amountPaise: 0 };
    row.amountPaise += amountPaise;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.amountPaise - a.amountPaise);
}

/**
 * Report for every date starting with `prefix` ('2026' or '2026-07').
 * Purchases are the expense. Payments are cash that left the farmer's hand.
 * The two are reported side by side and are never added together.
 */
function periodReport(prefix, shops, purchases, payments, farms = []) {
  const inPeriod = (date) => date.startsWith(prefix);
  const upToEnd = (date) => date.slice(0, prefix.length) <= prefix;
  const bills = live(purchases);
  const liveIds = new Set(bills.map((b) => b.id));
  const paid = live(payments).filter((p) => liveIds.has(p.purchaseId));
  const periodBills = bills.filter((b) => inPeriod(b.purchaseDate));
  const periodIds = new Set(periodBills.map((b) => b.id));
  const shopName = new Map(shops.map((s) => [s.id, s.name]));
  const farmName = new Map(farms.map((f) => [f.id, f.name]));
  const items = periodBills.flatMap((b) => b.items);

  const purchasedPaise = sum(periodBills, (b) => b.totalPaise);
  return {
    purchasedPaise,
    paidPaise: sum(paid.filter((p) => inPeriod(p.paidOn)), (p) => p.amountPaise),
    billCount: periodBills.length,
    // Of the bills made in this period, what was still unpaid when the period ended.
    newOutstandingPaise:
      purchasedPaise - sum(paid.filter((p) => periodIds.has(p.purchaseId) && upToEnd(p.paidOn)), (p) => p.amountPaise),
    // Everything owed to all shops when the period ended.
    closingOutstandingPaise:
      sum(bills.filter((b) => upToEnd(b.purchaseDate)), (b) => b.totalPaise) -
      sum(paid.filter((p) => upToEnd(p.paidOn)), (p) => p.amountPaise),
    byShop: groupSpend(
      periodBills.map((b) => ({ key: b.shopId, label: shopName.get(b.shopId) ?? '', amountPaise: b.totalPaise })),
    ),
    byProduct: groupSpend(
      items.map((i) => ({
        key: i.productName.trim().toLowerCase(),
        label: i.productName.trim(),
        amountPaise: i.amountPaise,
      })),
    ),
    byCategory: groupSpend(items.map((i) => ({ key: i.category, label: i.category, amountPaise: i.amountPaise }))),
    byFarm: groupSpend(items.flatMap(splitAmount).map((s) => ({ ...s, label: farmName.get(s.key) ?? s.key }))),
  };
}

const pad = (n) => String(n).padStart(2, '0');

export function monthlyReport(year, month, shops, purchases, payments, farms) {
  return { year, month, ...periodReport(`${year}-${pad(month)}`, shops, purchases, payments, farms) };
}

export function yearlyReport(year, shops, purchases, payments, farms) {
  const months = Array.from({ length: 12 }, (_, i) => {
    const r = periodReport(`${year}-${pad(i + 1)}`, shops, purchases, payments);
    return { month: i + 1, purchasedPaise: r.purchasedPaise, paidPaise: r.paidPaise };
  });
  return { year, ...periodReport(String(year), shops, purchases, payments, farms), months };
}

/**
 * What one farm used in a period: '' for all time, '2026', or '2026-07', and how much of that is paid by now.
 * unclearBills are bills with a payment that could also be for this farm.
 */
export function farmReport(farm, prefix, purchases, payments = []) {
  const bills = withBalances(purchases, payments);
  const parts = bills
    .filter((b) => b.purchaseDate.startsWith(prefix))
    .flatMap((bill) =>
      bill.items.flatMap((item) =>
        splitAmount(item).filter((s) => s.key === farm.id).map((s) => ({ bill, item, amountPaise: s.amountPaise, quantity: s.quantity })),
      ),
    );
  const spentPaise = sum(parts, (p) => p.amountPaise);
  const paying = new Map([...new Set(parts.map((p) => p.bill))].map((bill) => {
    const { parts: all, openPaise } = farmParts(bill);
    const own = all.find((p) => p.key === farm.id);
    return [bill.id, { ...own, openPaise, status: billStatus(own.costPaise, own.paidPaise) }];
  }));
  const paidPaise = sum([...paying.values()], (p) => p.paidPaise);
  return {
    spentPaise,
    paidPaise,
    leftPaise: spentPaise - paidPaise,
    unclearBills: [...paying].filter(([, p]) => p.leftPaise && p.openPaise).map(([id]) => id),
    perAcrePaise: farm.areaAcres ? Math.round(spentPaise / farm.areaAcres) : null,
    byCategory: groupSpend(parts.map((p) => ({ key: p.item.category, label: p.item.category, amountPaise: p.amountPaise }))),
    byProduct: groupSpend(
      parts.map((p) => ({ key: p.item.productName.trim().toLowerCase(), label: p.item.productName.trim(), amountPaise: p.amountPaise })),
    ),
    months: Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      spentPaise: sum(parts.filter((p) => Number(p.bill.purchaseDate.slice(5, 7)) === i + 1), (p) => p.amountPaise),
    })),
    entries: parts.map((p) => ({
      billId: p.bill.id, shopId: p.bill.shopId, purchaseDate: p.bill.purchaseDate,
      productName: p.item.productName, unit: p.item.unit, quantity: p.quantity, amountPaise: p.amountPaise,
      status: paying.get(p.bill.id).status, // of everything this farm got on that bill
    })),
  };
}

/** Bills with at least one product whose farm has not been chosen. */
export const billsWithoutFarm = (purchases) =>
  live(purchases).filter((b) => b.items.some((i) => !i.isShared && !(i.shares ?? []).length));

/**
 * Compares the farmer's balance for one shop with the figure the shop gave,
 * and points at entries that would explain the gap on their own.
 */
export function explainDifference(shopId, shopSaysPaise, purchases, payments) {
  const bills = withBalances(purchases, payments).filter((b) => b.shopId === shopId);
  const { remainingPaise } = totals(bills);
  const differencePaise = shopSaysPaise - remainingPaise;
  const gap = Math.abs(differencePaise);
  const suspects = [];
  if (differencePaise > 0) {
    // Shop says more is due: it may have missed a payment, or counted a bill twice.
    for (const bill of bills) {
      for (const p of bill.payments) {
        if (p.amountPaise === gap) suspects.push({ reason: 'PAYMENT_MISSED_BY_SHOP', bill, payment: p });
      }
    }
    for (const bill of bills) {
      if (bill.totalPaise === gap) suspects.push({ reason: 'BILL_COUNTED_TWICE_BY_SHOP', bill });
    }
  } else if (differencePaise < 0) {
    // Shop says less is due: it may have missed a bill, or the farmer forgot to record a payment.
    for (const bill of bills) {
      if (bill.totalPaise === gap) suspects.push({ reason: 'BILL_MISSED_BY_SHOP', bill });
    }
    suspects.push({ reason: 'PAYMENT_NOT_RECORDED', amountPaise: gap });
  }
  return { myBalancePaise: remainingPaise, shopSaysPaise, differencePaise, suspects };
}
