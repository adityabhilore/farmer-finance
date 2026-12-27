// Admins look after accounts. No route here returns a farmer's shops, bills or amounts.
import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { db } from '../lib/db.js';
import { requireUser } from '../lib/auth.js';
import { ApiError, idParam, notFound, parse } from '../lib/errors.js';
import { hashPassword, loginLimits, signIn } from './auth.js';

export const adminRoutes = Router();
adminRoutes.post('/login', ...loginLimits, async (req, res) => res.json(await signIn('ADMIN', req.body)));
adminRoutes.use(requireUser('ADMIN'));

const FARMER = { role: 'FARMER' };
const account = {
  id: true, name: true, mobile: true, village: true, taluka: true, district: true, state: true,
  crop: true, language: true, isActive: true, mustChangePassword: true, lastSeenAt: true, createdAt: true,
};

adminRoutes.get('/overview', async (_req, res) => {
  const monthAgo = new Date(Date.now() - 30 * 86400_000);
  const [farmers, active, joined, paused, bills, districts, crops, languages] = await Promise.all([
    db.user.count({ where: FARMER }),
    db.user.count({ where: { ...FARMER, lastSeenAt: { gte: monthAgo } } }),
    db.user.count({ where: { ...FARMER, createdAt: { gte: monthAgo } } }),
    db.user.count({ where: { ...FARMER, isActive: false } }),
    db.purchase.count(),
    db.user.groupBy({ by: ['state', 'district'], where: FARMER, _count: true }),
    db.user.groupBy({ by: ['crop'], where: FARMER, _count: true }),
    db.user.groupBy({ by: ['language'], where: FARMER, _count: true }),
  ]);
  const plain = (rows) => rows.map(({ _count, ...r }) => ({ ...r, farmers: _count })).sort((a, b) => b.farmers - a.farmers);
  res.json({
    farmers, active, joined, paused, bills,
    districts: plain(districts), crops: plain(crops), languages: plain(languages),
  });
});

const PAGE = 25;
adminRoutes.get('/farmers', async (req, res) => {
  const text = (v) => (typeof v === 'string' ? v.trim().slice(0, 80) : '');
  const search = text(req.query.search);
  const district = text(req.query.district);
  const status = text(req.query.status);
  const page = Math.min(Math.max(1, Math.trunc(Number(req.query.page)) || 1), 100000);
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
    db.user.findMany({ where, select: account, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE }),
  ]);
  res.json({ farmers, total, page, pages: Math.max(1, Math.ceil(total / PAGE)) });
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
  res.json({
    farmer: await db.user.update({ where: { id }, data: { isActive, tokenVersion: { increment: 1 } }, select: account }),
  });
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
  ]);
  res.json({ temporaryPassword });
});

adminRoutes.use((_req, _res) => {
  throw new ApiError(404, 'NOT_FOUND', 'This page does not exist.');
});
