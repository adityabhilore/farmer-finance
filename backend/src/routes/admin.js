// Admins look after accounts and run the app. Only adminRecords.js returns a farmer's shops, bills or amounts, and only while the farmer allows it.
import { Router } from 'express';
import { z } from 'zod';
import { deleteFarmerSchema, farmerSchema, mayDo, todayIST } from '@hishob/shared';
import { db } from '../lib/db.js';
import { removeAccount } from '../lib/account.js';
import { allow, requireUser } from '../lib/auth.js';
import { ApiError, idParam, notFound, parse } from '../lib/errors.js';
import { FARMER, farmerFilter, monthBack } from '../lib/farmers.js';
import { adminView, helpView } from '../lib/view.js';
import { live, readSettings } from '../lib/content.js';
import { hashPassword, loginLimits, mobileIsFree, signIn, temporary } from './auth.js';
import { adminHelpRoutes } from './adminHelp.js';
import { adminRecordRoutes } from './adminRecords.js';
import { adminReportRoutes, overTime } from './adminReports.js';
import { adminTeamRoutes } from './adminTeam.js';
import { adminContentRoutes, latestActions, logAction, paging } from './adminContent.js';

export const adminRoutes = Router();
adminRoutes.post('/login', ...loginLimits, async (req, res) => {
  const session = await signIn('ADMIN', req.body);
  await logAction(db, { user: session.user }, 'SIGNED_IN');
  res.json(session);
});
adminRoutes.get('/me', requireUser('ADMIN', { allowPasswordChange: true }), (req, res) => res.json({ me: adminView(req.user) }));
adminRoutes.use(requireUser('ADMIN'));
adminRoutes.use(adminContentRoutes);
adminRoutes.use(adminHelpRoutes);
adminRoutes.use(adminRecordRoutes);
adminRoutes.use(adminReportRoutes);
adminRoutes.use(adminTeamRoutes);

const account = {
  id: true, name: true, mobile: true, village: true, taluka: true, district: true, state: true,
  crop: true, language: true, isActive: true, mustChangePassword: true, lastSeenAt: true, supportUntil: true, createdAt: true,
};

/** The dashboard. Everyone sees the counts. The charts, names and activity need the same right as the page they come from. */
adminRoutes.get('/overview', async (req, res) => {
  const monthAgo = monthBack();
  const today = new Date(todayIST());
  const [farmers, active, joined, paused, bills, districts, crops, languages, settings, liveNotices, waitingHelp, actions, billsThisWeek, usedToday, oldestHelp, newest, charts] = await Promise.all([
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
    db.helpRequest.count({ where: { doneAt: null } }),
    mayDo(req.user) ? latestActions() : [], // only the main admin sees what others did
    db.purchase.count({ where: { createdAt: { gte: new Date(Date.now() - 7 * 86400_000) } } }),
    db.usageDay.findUnique({ where: { day: today } }),
    db.helpRequest.findFirst({ where: { doneAt: null }, orderBy: { createdAt: 'asc' }, select: { createdAt: true } }),
    mayDo(req.user, 'FARMERS', 'HELP') ? db.user.findMany({ where: FARMER, orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, name: true, village: true, district: true, createdAt: true } }) : [],
    mayDo(req.user, 'REPORTS') ? overTime() : null,
  ]);
  const plain = (rows) => rows.map(({ _count, ...r }) => ({ ...r, farmers: _count })).sort((a, b) => b.farmers - a.farmers);
  res.json({
    farmers, active, joined, paused, bills,
    districts: plain(districts), crops: plain(crops), languages: plain(languages),
    settings, liveNotices, waitingHelp, actions, billsThisWeek, newest, charts,
    usedToday: usedToday?.farmers ?? 0, waitingSince: oldestHelp?.createdAt ?? null,
  });
});

adminRoutes.get('/farmers', allow('FARMERS', 'HELP'), async (req, res) => {
  const { range, numbers } = paging(req);
  const where = farmerFilter(req.query);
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
adminRoutes.get('/farmers/:id', allow('FARMERS', 'HELP'), async (req, res) => {
  const found = await farmer(req);
  const help = await db.helpRequest.findMany({ where: { farmerId: found.id }, orderBy: { createdAt: 'desc' }, take: 20 });
  res.json({ farmer: found, help: help.map(helpView) });
});

/** What support did, for the farmer to see in the app. */
const tellFarmer = (tx, farmerId, action, changes = {}) => tx.history.create({ data: { farmerId, entity: 'ACCOUNT', entityId: farmerId, action, ...changes } });

adminRoutes.post('/farmers', allow('FARMERS'), async (req, res) => {
  const details = parse(farmerSchema, req.body);
  await mobileIsFree(details.mobile);
  const temporaryPassword = temporary();
  const passwordHash = await hashPassword(temporaryPassword);
  const added = await db.$transaction(async (tx) => {
    const row = await tx.user.create({ data: { ...details, passwordHash, mustChangePassword: true }, select: account });
    await tellFarmer(tx, row.id, 'ADDED');
    await logAction(tx, req, 'ACCOUNT_ADDED', { farmerId: row.id });
    return row;
  });
  res.status(201).json({ farmer: added, temporaryPassword });
});

adminRoutes.put('/farmers/:id', allow('FARMERS'), async (req, res) => {
  const old = await farmer(req);
  const details = parse(farmerSchema, req.body);
  const changed = Object.keys(details).filter((key) => details[key] !== old[key]);
  if (!changed.length) return res.json({ farmer: old });
  if (changed.includes('mobile')) await mobileIsFree(details.mobile);
  const only = (row) => Object.fromEntries(changed.map((key) => [key, row[key]]));
  const updated = await db.$transaction(async (tx) => {
    const row = await tx.user.update({ where: { id: old.id }, data: details, select: account });
    await tellFarmer(tx, old.id, 'DETAILS_CHANGED', { before: only(old), after: only(details) });
    await logAction(tx, req, 'DETAILS_CHANGED', { farmerId: old.id, details: changed }); // which ones, never what they say
    return row;
  });
  res.json({ farmer: updated });
});

/** Only when the farmer asks. The mobile number is sent again, so the wrong farmer is not deleted by a slip. */
adminRoutes.post('/farmers/:id/delete', allow(), async (req, res) => {
  const { id, mobile } = await farmer(req);
  if (parse(deleteFarmerSchema, req.body).mobile !== mobile) {
    throw new ApiError(400, 'INVALID', 'This is not the mobile number of this farmer.', { mobile: 'otherMobile' });
  }
  await removeAccount(id, (tx) => logAction(tx, req, 'ACCOUNT_DELETED'));
  res.json({ deleted: true });
});

adminRoutes.post('/farmers/:id/status', allow('FARMERS'), async (req, res) => {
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
adminRoutes.post('/farmers/:id/reset-password', allow('FARMERS'), async (req, res) => {
  const { id } = await farmer(req);
  const temporaryPassword = temporary();
  await db.$transaction([
    db.user.update({
      where: { id },
      data: {
        passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true, tokenVersion: { increment: 1 },
      },
    }),
    tellFarmer(db, id, 'PASSWORD_RESET'),
    logAction(db, req, 'PASSWORD_RESET', { farmerId: id }),
  ]);
  res.json({ temporaryPassword });
});

adminRoutes.use((_req, _res) => {
  throw new ApiError(404, 'NOT_FOUND', 'This page does not exist.');
});
