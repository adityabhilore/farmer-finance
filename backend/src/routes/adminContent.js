// Running the app: settings, messages to farmers, and the list of what admins did.
import { Router } from 'express';
import { z } from 'zod';
import { audienceSchema, listItemSchema, noticeSchema, settingsSchema, todayIST } from '@hishob/shared';
import { db } from '../lib/db.js';
import { allow } from '../lib/auth.js';
import { live, noticeView, readLists, readSettings } from '../lib/content.js';
import { ApiError, idParam, notFound, parse } from '../lib/errors.js';

export const adminContentRoutes = Router();

const PAGE = 25;
/** The page asked for, as Prisma options and as the numbers the website shows. */
export function paging(req) {
  const page = Math.min(Math.max(1, Math.trunc(Number(req.query.page)) || 1), 100000);
  return { range: { skip: (page - 1) * PAGE, take: PAGE }, numbers: (total) => ({ total, page, pages: Math.max(1, Math.ceil(total / PAGE)) }) };
}

/** Never put a password, a farmer's name or a mobile number in `details`. */
export const logAction = (tx, req, action, data = {}) => tx.adminLog.create({ data: { adminId: req.user.id, action, ...data } });

const LOG = {
  select: {
    id: true, action: true, details: true, createdAt: true,
    admin: { select: { name: true } }, farmer: { select: { id: true, name: true } }, notice: { select: { id: true, texts: true } },
  },
  orderBy: { createdAt: 'desc' },
};
export const latestActions = () => db.adminLog.findMany({ ...LOG, take: 6 });

adminContentRoutes.get('/log', allow(), async (req, res) => {
  const { range, numbers } = paging(req);
  const [total, actions] = await Promise.all([db.adminLog.count(), db.adminLog.findMany({ ...LOG, ...range })]);
  res.json({ actions, ...numbers(total) });
});

// ---- Settings

adminContentRoutes.get('/settings', allow('SETTINGS'), async (_req, res) => res.json({ settings: await readSettings() }));

adminContentRoutes.put('/settings', allow('SETTINGS'), async (req, res) => {
  const settings = parse(settingsSchema, req.body);
  await db.$transaction(async (tx) => {
    const old = await readSettings(tx);
    const changed = Object.keys(settings).filter((key) => settings[key] !== old[key]);
    for (const key of changed) {
      const value = settings[key];
      await tx.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
    }
    if (changed.length) {
      await logAction(tx, req, 'SETTINGS_CHANGED', { details: changed.map((key) => ({ key, from: old[key], to: settings[key] })) });
    }
  });
  res.json({ settings });
});

// ---- Product names and crops

adminContentRoutes.get('/lists', allow('SETTINGS'), async (_req, res) => res.json({ items: await readLists() }));

/** Two rows with the same name would look like a mistake in the app. */
async function nameIsFree({ kind, category, mr }, id) {
  const same = await db.listItem.findFirst({ where: { kind, category, mr: { equals: mr, mode: 'insensitive' }, ...(id && { NOT: { id } }) } });
  if (same) throw new ApiError(409, 'NAME_TAKEN', 'This name is already in the list.', { mr: 'nameTaken' });
}
const told = ({ kind, mr }) => ({ kind, name: mr });

adminContentRoutes.post('/lists', allow('SETTINGS'), async (req, res) => {
  const data = parse(listItemSchema, req.body);
  await nameIsFree(data);
  await db.$transaction([db.listItem.create({ data }), logAction(db, req, 'LIST_ADDED', { details: told(data) })]);
  res.status(201).json({ items: await readLists() });
});

adminContentRoutes.put('/lists/:id', allow('SETTINGS'), async (req, res) => {
  const id = idParam(req, 'Name');
  const old = await db.listItem.findUnique({ where: { id } });
  if (!old) throw notFound('Name');
  // The kind stays: a crop that a farm uses can never turn into a product.
  const data = parse(listItemSchema, { ...req.body, kind: old.kind });
  await nameIsFree(data, id);
  await db.$transaction([db.listItem.update({ where: { id }, data }), logAction(db, req, 'LIST_CHANGED', { details: told(data) })]);
  res.json({ items: await readLists() });
});

adminContentRoutes.post('/lists/:id/hidden', allow('SETTINGS'), async (req, res) => {
  const id = idParam(req, 'Name');
  const { hidden } = parse(z.object({ hidden: z.boolean({ error: 'required' }) }), req.body);
  const old = await db.listItem.findUnique({ where: { id } });
  if (!old) throw notFound('Name');
  await db.$transaction([
    db.listItem.update({ where: { id }, data: { hiddenAt: hidden ? new Date() : null } }),
    logAction(db, req, hidden ? 'LIST_HIDDEN' : 'LIST_SHOWN', { details: told(old) }),
  ]);
  res.json({ items: await readLists() });
});

// ---- Messages to farmers

const among = (list) => (list.length ? { in: list } : undefined);
/** How many farmers with a working account a message is for. */
const countAudience = ({ districts, crops, languages }) =>
  db.user.count({ where: { role: 'FARMER', isActive: true, district: among(districts), crop: among(crops), language: among(languages) } });

adminContentRoutes.get('/notices', allow('MESSAGES'), async (req, res) => {
  const { range, numbers } = paging(req);
  const [total, rows] = await Promise.all([db.notice.count(), db.notice.findMany({ orderBy: { createdAt: 'desc' }, ...range })]);
  const notices = await Promise.all(rows.map(async (n) => ({ ...noticeView(n), farmers: await countAudience(n) })));
  res.json({ notices, today: todayIST(), ...numbers(total) });
});

adminContentRoutes.post('/notices/audience', allow('MESSAGES'), async (req, res) => res.json({ farmers: await countAudience(parse(audienceSchema, req.body)) }));

adminContentRoutes.post('/notices', allow('MESSAGES'), async (req, res) => {
  const { endsOn, ...data } = parse(noticeSchema, req.body);
  if (endsOn < todayIST()) throw new ApiError(400, 'INVALID', 'Choose today or a later day.', { endsOn: 'pastDate' });
  const notice = await db.$transaction(async (tx) => {
    const row = await tx.notice.create({ data: { ...data, endsOn: new Date(endsOn) } });
    await logAction(tx, req, 'MESSAGE_SENT', { noticeId: row.id });
    return row;
  });
  res.status(201).json({ notice: noticeView(notice) });
});

adminContentRoutes.post('/notices/:id/stop', allow('MESSAGES'), async (req, res) => {
  const id = idParam(req, 'Message');
  await db.$transaction(async (tx) => {
    const { count } = await tx.notice.updateMany({ where: { id, ...live() }, data: { stoppedAt: new Date() } });
    if (count) await logAction(tx, req, 'MESSAGE_STOPPED', { noticeId: id });
    else if (!(await tx.notice.findUnique({ where: { id } }))) throw notFound('Message');
  });
  res.json({ stopped: true });
});
