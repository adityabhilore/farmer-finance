// Admins look after accounts and run the app. No route here returns a farmer's shops, bills or amounts.
import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { db } from '../lib/db.js';
import { requireUser } from '../lib/auth.js';
import { ApiError, idParam, notFound, parse } from '../lib/errors.js';
import { live, readSettings } from '../lib/content.js';
import { hashPassword, loginLimits, signIn } from './auth.js';
import { adminContentRoutes, latestActions, logAction, paging } from './adminContent.js';

export const adminRoutes = Router();
adminRoutes.post('/login', ...loginLimits, async (req, res) => {
  const session = await signIn('ADMIN', req.body);
  await logAction(db, { user: session.user }, 'SIGNED_IN');
  res.json(session);
});
adminRoutes.use(requireUser('ADMIN'));
adminRoutes.use(adminContentRoutes);

const FARMER = { role: 'FARMER' };
const account = {
  id: true, name: true, mobile: true, village: true, taluka: true, district: true, state: true,
  crop: true, language: true, isActive: true, mustChangePassword: true, lastSeenAt: true, createdAt: true,
};

adminRoutes.get('/overview', async (_req, res) => {
  const monthAgo = new Date(Date.now() - 30 * 86400_000);
  const [farmers, active, joined, paused, bills, districts, crops, languages, settings, liveNotices, actions] = await Promise.all([
    db.user.count({ where: FARMER }),
    db.user.count({ where: { ...FARMER, lastSeenAt: { gte: monthAgo } } }),
    db.user.count({ where: { ...FARMER, createdAt: { gte: monthAgo } } }),
    db.user.count({ where: { ...FARMER, isActive: false } }),
    db.purchase.count(),
    db.user.groupBy({ by: ['state', 'district'], where: FARMER, _count: true }),
    db.user.groupBy({ by: ['crop'], where: FARMER, _count: true }),
    db.user.groupBy({ by: ['language'], where: FARMER, _count: true }),
    readSettings(),
    db.notice.count({ where: live() }),
    latestActions(),
  ]);
  const plain = (rows) => rows.map(({ _count, ...r }) => ({ ...r, farmers: _count })).sort((a, b) => b.farmers - a.farmers);
  res.json({
    farmers, active, joined, paused, bills,
    districts: plain(districts), crops: plain(crops), languages: plain(languages),
    settings, liveNotices, actions,
  });
});

adminRoutes.get('/farmers', async (req, res) => {
  const text = (v) => (typeof v === 'string' ? v.trim().slice(0, 80) : '');
  const search = text(req.query.search);
  const district = text(req.query.district);
  const status = text(req.query.status);
  const { range, numbers } = paging(req);
  const like = { contains: search, mode: 'insensitive' };
  const where = {
    ...FARMER,
    ...(search && { OR: [{ name: like }, { mobile: like }, { village: like }, { taluka: like }] }),
    ...(district && { district }),
    ...(status === 'paused' && { isActive: false }),
    ...(status === 'active' && { isActive: true }),
  };
  const [total, farmers] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({ where, select: account, orderBy: { createdAt: 'desc' }, ...range }),
  ]);
  res.json({ farmers, ...numbers(total) });
});

async function farmer(req) {
  const found = await db.user.findFirst({ where: { id: idParam(req, 'Farmer'), ...FARMER }, select: account });
  if (!found) throw notFound('Farmer');
  return found;
}
adminRoutes.get('/farmers/:id', async (req, res) => res.json({ farmer: await farmer(req) }));

adminRoutes.post('/farmers/:id/status', async (req, res) => {
  const { id } = await farmer(req);
  const { isActive } = parse(z.object({ isActive: z.boolean({ error: 'required' }) }), req.body);
  const [updated] = await db.$transaction([
    db.user.update({ where: { id }, data: { isActive, tokenVersion: { increment: 1 } }, select: account }),
    logAction(db, req, isActive ? 'ACCOUNT_RESUMED' : 'ACCOUNT_PAUSED', { farmerId: id }),
  ]);
  res.json({ farmer: updated });
});

// Gives the admin a one-time password to read out. The farmer sees the reset in their own
// history and must choose a new password before any record opens.
adminRoutes.post('/farmers/:id/reset-password', async (req, res) => {
  const { id } = await farmer(req);
  const temporaryPassword = String(randomInt(10_000_000, 100_000_000));
  await db.$transaction([
    db.user.update({
      where: { id },
      data: {
        passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true, tokenVersion: { increment: 1 },
      },
    }),
    db.history.create({ data: { farmerId: id, entity: 'ACCOUNT', entityId: id, action: 'PASSWORD_RESET' } }),
    logAction(db, req, 'PASSWORD_RESET', { farmerId: id }),
  ]);
  res.json({ temporaryPassword });
});

adminRoutes.use((_req, _res) => {
  throw new ApiError(404, 'NOT_FOUND', 'This page does not exist.');
});
