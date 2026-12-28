// What admins fill in for the whole app, as the app and the website read it.
import { SETTINGS, todayIST } from '@hishob/shared';
import { db } from './db.js';

/** Every setting, with an empty text for what is not filled in. */
export async function readSettings(client = db) {
  const saved = Object.fromEntries((await client.setting.findMany()).map((s) => [s.key, s.value]));
  return Object.fromEntries(SETTINGS.map((key) => [key, saved[key] ?? '']));
}

/** Messages that are being shown today. */
export const live = () => ({ stoppedAt: null, endsOn: { gte: new Date(todayIST()) } });

export const noticeView = (n) => ({ ...n, endsOn: n.endsOn.toISOString().slice(0, 10) });

const meant = (list, value) => ({ OR: [{ [list]: { isEmpty: true } }, { [list]: { has: value } }] });
/** The messages for one farmer, newest first. */
export async function noticesFor(farmer) {
  const rows = await db.notice.findMany({
    where: { ...live(), AND: [meant('districts', farmer.district), meant('crops', farmer.crop), meant('languages', farmer.language)] },
    select: { id: true, texts: true, endsOn: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
  return rows.map(noticeView);
}

const listRow = { id: true, kind: true, category: true, mr: true, hi: true, en: true, hiddenAt: true };
/** Product names and crops, in the order they were added. */
export const readLists = () => db.listItem.findMany({ select: listRow, orderBy: { createdAt: 'asc' } });
