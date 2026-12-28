// A farmer's shops, bills and payments, only while that farmer lets support look. Nothing here changes a record.
import { Router } from 'express';
import { SUPPORT_HOURS } from '@hishob/shared';
import { db } from '../lib/db.js';
import { allow } from '../lib/auth.js';
import { ApiError, idParam, notFound } from '../lib/errors.js';
import { inTurn, loadFarms, loadLedger } from '../lib/ledger.js';
import { photoLink } from '../lib/photos.js';
import { logAction } from './adminContent.js';

export const adminRecordRoutes = Router();

const LINK_SECONDS = 60; // a photo link must not live much longer than the permission

/** The farmer, only while they allow it. Asked again on every request, so "Stop now" works at once. */
async function allowed(req) {
  const farmer = await db.user.findFirst({ where: { id: idParam(req, 'Farmer'), role: 'FARMER' }, select: { id: true, name: true, supportUntil: true } });
  if (!farmer) throw notFound('Farmer');
  if (!(farmer.supportUntil > new Date())) throw new ApiError(403, 'NOT_ALLOWED', 'This farmer does not let support see their records now.');
  return farmer;
}

/** The farmer sees that support looked, and Activity shows who. Once for each time the farmer allows it. */
async function noteLook(req, { id, supportUntil }) {
  const createdAt = { gte: new Date(supportUntil.getTime() - SUPPORT_HOURS * 3600_000) };
  const action = 'RECORDS_SEEN';
  const noted = (tx) => tx.adminLog.findFirst({ where: { farmerId: id, adminId: req.user.id, action, createdAt } });
  if (await noted(db)) return;
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id}::uuid FOR NO KEY UPDATE`; // two requests together write it once
    if (await noted(tx)) return;
    await logAction(tx, req, action, { farmerId: id });
    if (!(await tx.history.findFirst({ where: { farmerId: id, entity: 'ACCOUNT', action, createdAt } }))) {
      await tx.history.create({ data: { farmerId: id, entity: 'ACCOUNT', entityId: id, action } });
    }
  });
}

adminRecordRoutes.get('/farmers/:id/records', allow('HELP'), inTurn(async (req, res) => {
  const farmer = await allowed(req);
  await noteLook(req, farmer);
  const [[shops, purchases, payments], farms] = await Promise.all([loadLedger(farmer.id), loadFarms(farmer.id)]);
  res.set('Cache-Control', 'no-store').json({ farmer, shops, farms, purchases, payments });
}));

adminRecordRoutes.get('/farmers/:id/purchases/:billId/photo', allow('HELP'), async (req, res) => {
  const farmer = await allowed(req);
  await noteLook(req, farmer);
  const bill = await db.purchase.findFirst({ where: { id: idParam({ params: { id: req.params.billId } }, 'Bill'), farmerId: farmer.id } });
  if (!bill?.photoKey) throw notFound('Bill photo');
  res.set('Cache-Control', 'no-store').json({ url: photoLink(bill.photoKey, `${req.protocol}://${req.get('host')}`, LINK_SECONDS) });
});
