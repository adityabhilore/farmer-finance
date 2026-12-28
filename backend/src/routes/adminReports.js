// Numbers over time, and lists to open in Excel. Never an amount, and never which farmer has which bills.
import { Router } from 'express';
import { mayDo, todayIST } from '@hishob/shared';
import { db } from '../lib/db.js';
import { allow } from '../lib/auth.js';
import { farmerFilter } from '../lib/farmers.js';
import { ApiError, notFound } from '../lib/errors.js';
import { logAction } from './adminContent.js';

export const adminReportRoutes = Router();

const MONTHS = 12;
const DAYS = 30;
/** The last 12 months in India as YYYY-MM, oldest first. */
function lastMonths() {
  const [year, month] = todayIST().split('-').map(Number);
  return Array.from({ length: MONTHS }, (_, i) => new Date(Date.UTC(year, month - MONTHS + i, 1)).toISOString().slice(0, 7));
}

/** New farmers and bills in each month, and how many farmers used the app on each day. */
export async function overTime() {
  const months = lastMonths();
  // Times are saved in UTC. A new month starts at midnight in India.
  const start = new Date(`${months[0]}-01T00:00:00+05:30`);
  const [joined, bills, used] = await Promise.all([
    db.$queryRaw`SELECT to_char("createdAt" + interval '330 minutes', 'YYYY-MM') AS month, count(*)::int AS n FROM "User" WHERE role = 'FARMER' AND "createdAt" >= ${start} GROUP BY 1`,
    db.$queryRaw`SELECT to_char("createdAt" + interval '330 minutes', 'YYYY-MM') AS month, count(*)::int AS n FROM "Purchase" WHERE "createdAt" >= ${start} GROUP BY 1`,
    db.usageDay.findMany({ orderBy: { day: 'asc' }, where: { day: { gte: new Date(Date.parse(todayIST()) - (DAYS - 1) * 86400_000) } } }),
  ]);
  const fill = (rows) => months.map((month) => ({ month, n: rows.find((r) => r.month === month)?.n ?? 0 }));
  const first = await db.usageDay.findFirst({ orderBy: { day: 'asc' } });
  // Days before the counting started are left out, so they do not look like days when nobody came.
  const days = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const day = new Date(Date.parse(todayIST()) - i * 86400_000);
    if (first && day >= first.day) days.push({ day: day.toISOString().slice(0, 10), n: used.find((u) => u.day.getTime() === day.getTime())?.farmers ?? 0 });
  }
  return { joined: fill(joined), bills: fill(bills), used: days };
}

adminReportRoutes.get('/reports', allow('REPORTS'), async (_req, res) => res.json(await overTime()));

/** One cell. A text that starts like a formula gets a ' in front, so Excel never runs what somebody typed as their name. */
const cell = (value) => {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};
const moment = (date) => (date ? new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 16).replace('T', ' ') : '');
const BATCH = 1000;

const farmerRow = { id: true, name: true, mobile: true, village: true, taluka: true, district: true, state: true, crop: true, language: true, isActive: true, lastSeenAt: true, createdAt: true };
const SHEETS = {
  farmers: {
    rights: ['FARMERS'],
    head: ['Name', 'Mobile', 'Village', 'Taluka', 'District', 'State', 'Main crop', 'Language', 'Account', 'Joined', 'Last opened'],
    read: (page, query) => db.user.findMany({ where: farmerFilter(query), select: farmerRow, ...page }),
    row: (f) => [f.name, f.mobile, f.village, f.taluka, f.district, f.state, f.crop, f.language, f.isActive ? 'Active' : 'Paused', moment(f.createdAt), moment(f.lastSeenAt)],
  },
  help: {
    rights: ['HELP'],
    head: ['Asked on', 'Name', 'Mobile', 'Topic', 'Question', 'Done on', 'Answer'],
    read: (page) => db.helpRequest.findMany({ include: { farmer: { select: { name: true, mobile: true } } }, ...page }),
    row: (h) => [moment(h.createdAt), h.farmer.name, h.farmer.mobile, h.topic, h.text, moment(h.doneAt), h.answer],
  },
};

/** Needs the right to download and the right to see that list. */
adminReportRoutes.get('/reports/:name.csv', allow('REPORTS'), async (req, res) => {
  const sheet = Object.hasOwn(SHEETS, req.params.name) ? SHEETS[req.params.name] : null;
  if (!sheet) throw notFound('List');
  if (!mayDo(req.user, ...sheet.rights)) throw new ApiError(403, 'NO_RIGHT', 'Your login does not allow this. Ask the main admin.');
  await logAction(db, req, 'DOWNLOADED', { details: { list: req.params.name } });
  const read = (last) => sheet.read({ orderBy: { id: 'asc' }, take: BATCH, ...(last && { cursor: { id: last }, skip: 1 }) }, req.query);
  let rows = await read(); // before the first byte, so a problem still gives a clear answer
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="hishob-${req.params.name}-${todayIST()}.csv"`, 'Cache-Control': 'no-store' });
  res.write(`\uFEFF${sheet.head.map(cell).join(',')}\r\n`); // the first character tells Excel that this is Unicode
  // A thousand at a time, so a long list does not fill the memory.
  while (rows.length && !res.destroyed) {
    if (!res.write(rows.map((r) => `${sheet.row(r).map(cell).join(',')}\r\n`).join(''))) await new Promise((go) => { res.once('drain', go); res.once('close', go); });
    rows = rows.length === BATCH ? await read(rows.at(-1).id) : [];
  }
  res.end();
});
