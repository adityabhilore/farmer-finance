// Shops, bills, payments, balances and reports. Every query is limited to the signed-in farmer.
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import {
  billFarmsSchema, correctionSchema, dashboard, FARM_CROPS, farmReport, farmSchema, helpSchema, lineAmount, MAX_BILL_FILE_BYTES, MAX_PAISE, MAX_WAITING_HELP, monthlyReport, NO_FARM,
  paymentFarmsSchema, paymentSchema, purchaseSchema, SHARED, shopSchema, shopSummaries, splitIsRight, SUPPORT_HOURS, supportAccessSchema, todayIST, voidSchema, withBalances, yearlyReport,
} from '@hishob/shared';
import { db } from '../lib/db.js';
import { noticesFor, readLists, readSettings } from '../lib/content.js';
import { requireUser } from '../lib/auth.js';
import { ApiError, idParam, notFound, parse } from '../lib/errors.js';
import { inTurn, ITEMS, loadFarms, loadLedger } from '../lib/ledger.js';
import { photoLink, removePhoto, savePhoto } from '../lib/photos.js';
import { farmView, helpView, historyView, paymentView, purchaseView, shopView, userView } from '../lib/view.js';

export const recordRoutes = Router();
recordRoutes.use(requireUser('FARMER'));

const day = (text) => new Date(`${text}T00:00:00.000Z`);
// Files go to the disk while they arrive, so many large PDFs together do not fill the memory.
const upload = multer({ dest: join(tmpdir(), 'hishob-uploads'), limits: { fileSize: MAX_BILL_FILE_BYTES, files: 1 } });

/** A phone may send the same entry twice after a bad connection. The second one returns the first. */
async function alreadySaved(model, id, farmerId, include) {
  const row = id && (await model.findUnique({ where: { id }, include }));
  if (!row) return null;
  if (row.farmerId !== farmerId) throw new ApiError(409, 'ID_TAKEN', 'This entry could not be saved. Add it again.');
  return row;
}

/** Saves a new entry once, even when a phone sends it twice at the same moment: one farmer's new entries go one by one. */
async function saveOnce(table, id, farmerId, create, include) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${farmerId}::uuid FOR NO KEY UPDATE`;
    const saved = await alreadySaved(tx[table], id, farmerId, include);
    return saved ? { row: saved, status: 200 } : { row: await create(tx), status: 201 };
  });
}

async function ownShop(tx, id, farmerId) {
  const shop = await tx.shop.findFirst({ where: { id, farmerId } });
  if (!shop) throw notFound('Shop');
  return shop;
}

/** A crop that is drawn in the app, or one that an admin added. */
async function knownCrop(crop) {
  if (!FARM_CROPS.includes(crop) && !(await db.listItem.findFirst({ where: { id: crop, kind: 'CROP' } }))) throw notFound('Crop');
}

/** Every farm named on a product must belong to this farmer. */
async function ownFarms(tx, items, farmerId) {
  await ownFarmIds(tx, [...new Set(items.flatMap((i) => i.shares.map((s) => s.farmId)))], farmerId);
}
/** `keys` can also hold SHARED and NO_FARM, which are not farms. */
async function ownFarmIds(tx, keys, farmerId) {
  const ids = keys.filter((key) => ![SHARED, NO_FARM].includes(key));
  if (ids.length && (await tx.farm.count({ where: { id: { in: ids }, farmerId } })) !== ids.length) throw notFound('Farm');
}

/** Locks the bill so two payments arriving together cannot both use the same remaining amount. */
async function lockBill(tx, id, farmerId) {
  await tx.$queryRaw`SELECT id FROM "Purchase" WHERE id = ${id}::uuid AND "farmerId" = ${farmerId}::uuid FOR UPDATE`;
  const bill = await tx.purchase.findFirst({ where: { id, farmerId }, include: { ...ITEMS, payments: true } });
  if (!bill) throw notFound('Bill');
  const paidPaise = bill.payments.filter((p) => !p.voidedAt).reduce((t, p) => t + p.amountPaise, 0);
  return { bill, paidPaise };
}
const mustBeLive = (row, message) => {
  if (row.voidedAt) throw new ApiError(409, 'CANCELLED', message);
};

function priceItems(items) {
  const rows = items.map((item, position) => ({
    ...item, position, amountPaise: lineAmount(item.quantity, item.pricePaise),
  }));
  const totalPaise = rows.reduce((t, r) => t + r.amountPaise, 0);
  if (totalPaise <= 0) throw new ApiError(400, 'INVALID', 'The bill total must be more than zero.', { items: 'badAmount' });
  if (totalPaise > MAX_PAISE) throw new ApiError(400, 'INVALID', 'The bill total is too large.', { items: 'amountTooBig' });
  return { rows, totalPaise, create: rows.map(({ shares, ...row }) => ({ ...row, shares: { create: shares } })) };
}

function checkPayment(payment, purchaseDate, remainingPaise, prefix = '') {
  if (payment.amountPaise > remainingPaise) {
    throw new ApiError(409, 'OVERPAID', 'This is more than the amount left on the bill.', {
      [`${prefix}amountPaise`]: 'moreThanDue',
    });
  }
  if (payment.paidOn < purchaseDate) {
    throw new ApiError(400, 'INVALID', 'A payment cannot be dated before its bill.', { [`${prefix}paidOn`]: 'beforeBill' });
  }
}

const log = (tx, farmerId, entry) => tx.history.create({ data: { farmerId, ...entry } });

// ---- Everything at once, for the phone's offline copy

recordRoutes.get('/snapshot', inTurn(async (req, res) => {
  const [[shops, purchases, payments], farms, history, help, notices, info, lists] = await Promise.all([
    loadLedger(req.user.id),
    loadFarms(req.user.id),
    db.history.findMany({ where: { farmerId: req.user.id }, orderBy: { createdAt: 'asc' } }),
    db.helpRequest.findMany({ where: { farmerId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
    noticesFor(req.user),
    readSettings(),
    readLists(),
  ]);
  res.json({
    user: userView(req.user), shops, farms, purchases, payments,
    history: history.map(historyView), help: help.map(helpView), notices, info, lists, takenAt: new Date(),
  });
}));

// ---- Letting support look at the records

recordRoutes.post('/support-access', async (req, res) => {
  const { allow } = parse(supportAccessSchema, req.body);
  const supportUntil = allow ? new Date(Date.now() + SUPPORT_HOURS * 3600_000) : null;
  await db.user.update({ where: { id: req.user.id }, data: { supportUntil } });
  res.json({ supportUntil });
});

// ---- Questions to support

recordRoutes.post('/help', async (req, res) => {
  const data = parse(helpSchema, req.body);
  const farmerId = req.user.id;
  const { row, status } = await saveOnce('helpRequest', data.id, farmerId, async (tx) => {
    if ((await tx.helpRequest.count({ where: { farmerId, doneAt: null } })) >= MAX_WAITING_HELP) {
      throw new ApiError(409, 'HELP_FULL', 'Wait for an answer to your earlier questions first.');
    }
    return tx.helpRequest.create({ data: { ...data, farmerId } });
  });
  res.status(status).json({ help: helpView(row) });
});

// ---- Shops

recordRoutes.get('/shops', inTurn(async (req, res) => res.json({ shops: shopSummaries(...(await loadLedger(req.user.id))) })));

recordRoutes.post('/shops', async (req, res) => {
  const data = parse(shopSchema, req.body);
  const farmerId = req.user.id;
  const { row, status } = await saveOnce('shop', data.id, farmerId, (tx) => tx.shop.create({ data: { ...data, farmerId } }));
  res.status(status).json({ shop: shopView(row) });
});

recordRoutes.get('/shops/:id', inTurn(async (req, res) => {
  const id = idParam(req, 'Shop');
  const [shops, purchases, payments] = await loadLedger(req.user.id);
  const shop = shopSummaries(shops.filter((s) => s.id === id), purchases, payments)[0];
  if (!shop) throw notFound('Shop');
  res.json({ shop, purchases: withBalances(purchases.filter((p) => p.shopId === id), payments) });
}));

recordRoutes.put('/shops/:id', async (req, res) => {
  const id = idParam(req, 'Shop');
  const { id: _ignored, ...data } = parse(shopSchema, req.body);
  await ownShop(db, id, req.user.id);
  res.json({ shop: shopView(await db.shop.update({ where: { id }, data })) });
});

recordRoutes.post('/shops/:id/archive', inTurn(async (req, res) => {
  const id = idParam(req, 'Shop');
  await ownShop(db, id, req.user.id);
  const [shops, purchases, payments] = await loadLedger(req.user.id);
  const { remainingPaise } = shopSummaries(shops.filter((s) => s.id === id), purchases, payments)[0];
  if (remainingPaise > 0) throw new ApiError(409, 'SHOP_HAS_DUES', 'Clear what you owe this shop before hiding it.');
  res.json({ shop: shopView(await db.shop.update({ where: { id }, data: { archivedAt: new Date() } })) });
}));

recordRoutes.post('/shops/:id/restore', async (req, res) => {
  const id = idParam(req, 'Shop');
  await ownShop(db, id, req.user.id);
  res.json({ shop: shopView(await db.shop.update({ where: { id }, data: { archivedAt: null } })) });
});

// ---- Farms. They show what each crop cost. Money owed stays with the shop.

async function ownFarm(id, farmerId) {
  const farm = await db.farm.findFirst({ where: { id, farmerId } });
  if (!farm) throw notFound('Farm');
  return farm;
}

recordRoutes.get('/farms', inTurn(async (req, res) => {
  const [farms, [, purchases, payments]] = await Promise.all([loadFarms(req.user.id), loadLedger(req.user.id)]);
  const total = (farm) => {
    const { spentPaise, perAcrePaise, paidPaise, leftPaise } = farmReport(farm, '', purchases, payments);
    return { ...farm, spentPaise, perAcrePaise, paidPaise, leftPaise };
  };
  res.json({ farms: farms.map(total) });
}));

recordRoutes.post('/farms', async (req, res) => {
  const data = parse(farmSchema, req.body);
  await knownCrop(data.crop);
  const farmerId = req.user.id;
  const { row, status } = await saveOnce('farm', data.id, farmerId, (tx) => tx.farm.create({ data: { ...data, farmerId } }));
  res.status(status).json({ farm: farmView(row) });
});

recordRoutes.get('/farms/:id', inTurn(async (req, res) => {
  const farm = farmView(await ownFarm(idParam(req, 'Farm'), req.user.id));
  const [, purchases, payments] = await loadLedger(req.user.id);
  let prefix = '';
  if (req.query.year !== undefined) prefix = String(numberQuery(req, 'year', null, 2000, 2100));
  if (prefix && req.query.month !== undefined) prefix += `-${String(numberQuery(req, 'month', null, 1, 12)).padStart(2, '0')}`;
  res.json({ farm, report: farmReport(farm, prefix, purchases, payments) });
}));

recordRoutes.put('/farms/:id', async (req, res) => {
  const id = idParam(req, 'Farm');
  const { id: _ignored, ...data } = parse(farmSchema, req.body);
  await ownFarm(id, req.user.id);
  await knownCrop(data.crop);
  res.json({ farm: farmView(await db.farm.update({ where: { id }, data })) });
});

for (const [action, archived] of [['archive', true], ['restore', false]]) {
  recordRoutes.post(`/farms/:id/${action}`, async (req, res) => {
    const id = idParam(req, 'Farm');
    await ownFarm(id, req.user.id);
    res.json({ farm: farmView(await db.farm.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } })) });
  });
}

// ---- Bills

recordRoutes.get('/purchases', inTurn(async (req, res) => {
  const [, purchases, payments] = await loadLedger(req.user.id);
  const { status, shopId } = req.query;
  let bills = withBalances(purchases, payments);
  if (status === 'paid') bills = bills.filter((b) => b.status === 'PAID');
  if (status === 'pending') bills = bills.filter((b) => b.status !== 'PAID');
  if (shopId) bills = bills.filter((b) => b.shopId === shopId);
  res.json({ purchases: bills });
}));

recordRoutes.post('/purchases', async (req, res) => {
  const { items, payment, ...data } = parse(purchaseSchema, req.body);
  const farmerId = req.user.id;
  const { create, totalPaise } = priceItems(items);
  if (payment) checkPayment(payment, data.purchaseDate, totalPaise, 'payment.');

  const { row, status } = await saveOnce('purchase', data.id, farmerId, async (tx) => {
    await ownShop(tx, data.shopId, farmerId);
    await ownFarms(tx, items, farmerId);
    const bill = await tx.purchase.create({
      data: {
        ...data, farmerId, totalPaise, originalTotalPaise: totalPaise,
        purchaseDate: day(data.purchaseDate), items: { create },
      },
      include: ITEMS,
    });
    await log(tx, farmerId, {
      entity: 'PURCHASE', entityId: bill.id, purchaseId: bill.id, action: 'CREATED', after: { totalPaise },
    });
    if (payment) await addPayment(tx, farmerId, bill.id, payment);
    return bill;
  }, ITEMS);
  res.status(status).json({ purchase: purchaseView(row) });
});

recordRoutes.get('/purchases/:id', async (req, res) => {
  const id = idParam(req, 'Bill');
  const farmerId = req.user.id;
  const [bill, history] = await Promise.all([
    db.purchase.findFirst({ where: { id, farmerId }, include: { ...ITEMS, payments: true, shop: true } }),
    db.history.findMany({ where: { purchaseId: id, farmerId }, orderBy: { createdAt: 'asc' } }),
  ]);
  if (!bill) throw notFound('Bill');
  const { shop, ...rest } = bill;
  const payments = bill.payments.map(paymentView);
  const view = purchaseView(rest);
  const [balance] = withBalances([{ ...view, voidedAt: null }], payments);
  res.json({
    purchase: { ...balance, voidedAt: view.voidedAt, payments },
    shop: shopView(shop),
    history: history.map(historyView),
  });
});

// Corrects a bill. The first total stays in originalTotalPaise and the old version goes to history.
recordRoutes.put('/purchases/:id', async (req, res) => {
  const id = idParam(req, 'Bill');
  const farmerId = req.user.id;
  const { operationId, reason, items, ...data } = parse(correctionSchema, req.body);
  const { create, totalPaise } = priceItems(items);
  const purchase = await db.$transaction(async (tx) => {
    const { bill, paidPaise } = await lockBill(tx, id, farmerId);
    if (await alreadySaved(tx.history, operationId, farmerId)) return bill;
    mustBeLive(bill, 'This bill was cancelled, so it cannot be changed.');
    await ownShop(tx, data.shopId, farmerId);
    await ownFarms(tx, items, farmerId);
    if (totalPaise < paidPaise) {
      throw new ApiError(409, 'BELOW_PAID', 'The new total is less than what you already paid on this bill.', {
        items: 'belowPaid',
      });
    }
    if (bill.payments.some((p) => !p.voidedAt && p.paidOn < day(data.purchaseDate))) {
      throw new ApiError(409, 'INVALID', 'A payment on this bill is dated before the new bill date.', {
        purchaseDate: 'afterPayment',
      });
    }
    await tx.purchaseItem.deleteMany({ where: { purchaseId: id } });
    const updated = await tx.purchase.update({
      where: { id },
      data: { ...data, totalPaise, purchaseDate: day(data.purchaseDate), items: { create } },
      include: ITEMS,
    });
    await log(tx, farmerId, {
      ...(operationId && { id: operationId }),
      entity: 'PURCHASE', entityId: id, purchaseId: id, action: 'CORRECTED', reason,
      before: purchaseView(bill), after: purchaseView(updated),
    });
    return updated;
  });
  res.json({ purchase: purchaseView(purchase) });
});

// Says which farm each product was for. Amounts do not change, so no reason is asked.
recordRoutes.put('/purchases/:id/farms', async (req, res) => {
  const id = idParam(req, 'Bill');
  const farmerId = req.user.id;
  const { operationId, items } = parse(billFarmsSchema, req.body);
  const purchase = await db.$transaction(async (tx) => {
    const { bill } = await lockBill(tx, id, farmerId);
    if (await alreadySaved(tx.history, operationId, farmerId)) return bill;
    mustBeLive(bill, 'This bill was cancelled, so it cannot be changed.');
    const rows = bill.items.slice().sort((a, b) => a.position - b.position);
    if (rows.length !== items.length || rows.some((row, i) => !splitIsRight(items[i], Number(row.quantity)))) {
      throw new ApiError(400, 'INVALID', 'The parts given to farms must add up to the quantity bought.', { items: 'splitMismatch' });
    }
    await ownFarms(tx, items, farmerId);
    await tx.itemShare.deleteMany({ where: { itemId: { in: rows.map((r) => r.id) } } });
    for (const [i, row] of rows.entries()) {
      const { shares, isShared } = items[i];
      await tx.purchaseItem.update({ where: { id: row.id }, data: { isShared, shares: { create: shares } } });
    }
    await log(tx, farmerId, {
      ...(operationId && { id: operationId }), entity: 'PURCHASE', entityId: id, purchaseId: id, action: 'FARMS_CHANGED',
    });
    return tx.purchase.findUnique({ where: { id }, include: ITEMS });
  });
  res.json({ purchase: purchaseView(purchase) });
});

recordRoutes.post('/purchases/:id/void', async (req, res) => {
  const id = idParam(req, 'Bill');
  const farmerId = req.user.id;
  const { operationId, reason } = parse(voidSchema, req.body);
  const purchase = await db.$transaction(async (tx) => {
    const { bill, paidPaise } = await lockBill(tx, id, farmerId);
    if (bill.voidedAt) return bill;
    if (paidPaise > 0) {
      throw new ApiError(409, 'BILL_HAS_PAYMENTS', 'Cancel the payments on this bill first.');
    }
    const updated = await tx.purchase.update({
      where: { id }, data: { voidedAt: new Date(), voidReason: reason }, include: ITEMS,
    });
    await log(tx, farmerId, {
      ...(operationId && { id: operationId }),
      entity: 'PURCHASE', entityId: id, purchaseId: id, action: 'CANCELLED', reason, before: { totalPaise: bill.totalPaise },
    });
    return updated;
  });
  res.json({ purchase: purchaseView(purchase) });
});

recordRoutes.post('/purchases/:id/photo', upload.single('photo'), async (req, res) => {
  const id = idParam(req, 'Bill');
  const farmerId = req.user.id;
  if (!req.file) throw new ApiError(400, 'BAD_PHOTO', 'Choose a bill photo or PDF.');
  let photoKey;
  try {
    if (!(await db.purchase.findFirst({ where: { id, farmerId } }))) throw notFound('Bill');
    photoKey = await savePhoto(req.file.path);
  } finally {
    await rm(req.file.path, { force: true });
  }
  const [purchase, oldKey] = await db.$transaction(async (tx) => {
    const { bill } = await lockBill(tx, id, farmerId);
    await log(tx, farmerId, {
      entity: 'PURCHASE', entityId: id, purchaseId: id, action: bill.photoKey ? 'PHOTO_REPLACED' : 'PHOTO_ADDED',
    });
    return [await tx.purchase.update({ where: { id }, data: { photoKey }, include: ITEMS }), bill.photoKey];
  }).catch(async (error) => {
    // The bill is gone, for example because the account was deleted during the upload.
    if (error instanceof ApiError) await removePhoto(photoKey).catch(console.error);
    throw error;
  });
  if (oldKey) await removePhoto(oldKey).catch(console.error); // nothing points to the replaced file any more
  res.status(201).json({ purchase: purchaseView(purchase) });
});

recordRoutes.get('/purchases/:id/photo', async (req, res) => {
  const bill = await db.purchase.findFirst({ where: { id: idParam(req, 'Bill'), farmerId: req.user.id } });
  if (!bill?.photoKey) throw notFound('Bill photo');
  res.json({ url: photoLink(bill.photoKey, `${req.protocol}://${req.get('host')}`), isPdf: bill.photoKey.endsWith('.pdf') });
});

// ---- Payments

async function addPayment(tx, farmerId, purchaseId, data) {
  await ownFarmIds(tx, data.forFarms, farmerId);
  const payment = await tx.payment.create({ data: { ...data, purchaseId, farmerId, paidOn: day(data.paidOn) } });
  await log(tx, farmerId, {
    entity: 'PAYMENT', entityId: payment.id, purchaseId, action: 'CREATED',
    after: { amountPaise: data.amountPaise, method: data.method, paidOn: data.paidOn },
  });
  return payment;
}

recordRoutes.post('/payments', async (req, res) => {
  const { purchaseId, ...data } = parse(paymentSchema, req.body);
  const farmerId = req.user.id;
  const { payment, isNew } = await db.$transaction(async (tx) => {
    const { bill, paidPaise } = await lockBill(tx, purchaseId, farmerId);
    const saved = await alreadySaved(tx.payment, data.id, farmerId);
    if (saved) return { payment: saved, isNew: false };
    mustBeLive(bill, 'This bill was cancelled, so it cannot take a payment.');
    checkPayment(data, bill.purchaseDate.toISOString().slice(0, 10), bill.totalPaise - paidPaise);
    return { payment: await addPayment(tx, farmerId, purchaseId, data), isNew: true };
  });
  res.status(isNew ? 201 : 200).json({ payment: paymentView(payment) });
});

// Says which farms' part a payment was for. The amount does not change, so no reason is asked.
recordRoutes.put('/payments/:id/farms', async (req, res) => {
  const id = idParam(req, 'Payment');
  const farmerId = req.user.id;
  const { operationId, forFarms } = parse(paymentFarmsSchema, req.body);
  const payment = await db.$transaction(async (tx) => {
    const found = await tx.payment.findFirst({ where: { id, farmerId } });
    if (!found) throw notFound('Payment');
    await lockBill(tx, found.purchaseId, farmerId);
    const current = await tx.payment.findUnique({ where: { id } });
    if (await alreadySaved(tx.history, operationId, farmerId)) return current;
    mustBeLive(current, 'This payment was cancelled, so it cannot be changed.');
    await ownFarmIds(tx, forFarms, farmerId);
    await log(tx, farmerId, {
      ...(operationId && { id: operationId }), entity: 'PAYMENT', entityId: id, purchaseId: current.purchaseId, action: 'FARMS_CHANGED',
      after: { amountPaise: current.amountPaise },
    });
    return tx.payment.update({ where: { id }, data: { forFarms } });
  });
  res.json({ payment: paymentView(payment) });
});

recordRoutes.post('/payments/:id/void', async (req, res) => {
  const id = idParam(req, 'Payment');
  const farmerId = req.user.id;
  const { operationId, reason } = parse(voidSchema, req.body);
  const payment = await db.$transaction(async (tx) => {
    const found = await tx.payment.findFirst({ where: { id, farmerId } });
    if (!found) throw notFound('Payment');
    await lockBill(tx, found.purchaseId, farmerId);
    const current = await tx.payment.findUnique({ where: { id } });
    if (current.voidedAt) return current;
    await log(tx, farmerId, {
      ...(operationId && { id: operationId }),
      entity: 'PAYMENT', entityId: id, purchaseId: current.purchaseId, action: 'CANCELLED', reason,
      before: { amountPaise: current.amountPaise },
    });
    return tx.payment.update({ where: { id }, data: { voidedAt: new Date(), voidReason: reason } });
  });
  res.json({ payment: paymentView(payment) });
});

// ---- Dashboard and reports

recordRoutes.get('/dashboard', inTurn(async (req, res) => {
  const ledger = await loadLedger(req.user.id);
  res.json({ dashboard: dashboard(...ledger), shops: shopSummaries(...ledger) });
}));

function numberQuery(req, name, fallback, min, max) {
  const value = req.query[name] === undefined ? fallback : Number(req.query[name]);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new ApiError(400, 'INVALID', `${name} is not valid.`, { [name]: 'badDate' });
  }
  return value;
}
recordRoutes.get('/reports/monthly', inTurn(async (req, res) => {
  const [y, m] = todayIST().split('-').map(Number);
  const year = numberQuery(req, 'year', y, 2000, 2100);
  const month = numberQuery(req, 'month', m, 1, 12);
  res.json({ report: monthlyReport(year, month, ...(await loadLedger(req.user.id)), await loadFarms(req.user.id)) });
}));
recordRoutes.get('/reports/yearly', inTurn(async (req, res) => {
  const year = numberQuery(req, 'year', Number(todayIST().slice(0, 4)), 2000, 2100);
  res.json({ report: yearlyReport(year, ...(await loadLedger(req.user.id)), await loadFarms(req.user.id)) });
}));
