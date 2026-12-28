// The other admins. Only a main admin comes here, and never changes their own login, so one main admin always stays.
import { Router } from 'express';
import { z } from 'zod';
import { teamSchema } from '@hishob/shared';
import { db } from '../lib/db.js';
import { allow } from '../lib/auth.js';
import { ApiError, idParam, notFound, parse } from '../lib/errors.js';
import { adminView } from '../lib/view.js';
import { logAction } from './adminContent.js';
import { hashPassword, mobileIsFree, temporary } from './auth.js';

export const adminTeamRoutes = Router();
adminTeamRoutes.use('/team', allow());

const ADMIN = { role: 'ADMIN' };
const team = async () => (await db.user.findMany({ where: ADMIN, orderBy: { createdAt: 'asc' } })).map(adminView);

async function other(req) {
  const id = idParam(req, 'Admin');
  if (id === req.user.id) throw new ApiError(409, 'YOURSELF', 'You cannot change your own login here.');
  const found = await db.user.findFirst({ where: { id, ...ADMIN } });
  if (!found) throw notFound('Admin');
  return found;
}

adminTeamRoutes.get('/team', async (_req, res) => res.json({ team: await team() }));

adminTeamRoutes.post('/team', async (req, res) => {
  const data = parse(teamSchema, req.body);
  await mobileIsFree(data.mobile);
  const temporaryPassword = temporary();
  const passwordHash = await hashPassword(temporaryPassword);
  await db.$transaction([
    db.user.create({ data: { ...data, ...ADMIN, passwordHash, mustChangePassword: true, village: '', taluka: '', district: '', state: '' } }),
    logAction(db, req, 'ADMIN_ADDED', { details: { name: data.name, rights: data.rights } }),
  ]);
  res.status(201).json({ team: await team(), temporaryPassword });
});

adminTeamRoutes.put('/team/:id', async (req, res) => {
  const { id, mobile } = await other(req);
  const data = parse(teamSchema, req.body);
  if (data.mobile !== mobile) await mobileIsFree(data.mobile);
  await db.$transaction([
    db.user.update({ where: { id }, data }),
    logAction(db, req, 'ADMIN_CHANGED', { details: { name: data.name, rights: data.rights } }),
  ]);
  res.json({ team: await team() });
});

adminTeamRoutes.post('/team/:id/status', async (req, res) => {
  const { id, name } = await other(req);
  const { isActive } = parse(z.object({ isActive: z.boolean({ error: 'required' }) }), req.body);
  await db.$transaction([
    db.user.update({ where: { id }, data: { isActive, tokenVersion: { increment: 1 } } }),
    logAction(db, req, isActive ? 'ADMIN_RESUMED' : 'ADMIN_PAUSED', { details: { name } }),
  ]);
  res.json({ team: await team() });
});

adminTeamRoutes.post('/team/:id/reset-password', async (req, res) => {
  const { id, name } = await other(req);
  const temporaryPassword = temporary();
  const passwordHash = await hashPassword(temporaryPassword);
  await db.$transaction([
    db.user.update({ where: { id }, data: { passwordHash, mustChangePassword: true, tokenVersion: { increment: 1 } } }),
    logAction(db, req, 'ADMIN_PASSWORD_RESET', { details: { name } }),
  ]);
  res.json({ temporaryPassword });
});
