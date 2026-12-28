import { db } from './db.js';
import { removePhoto } from './photos.js';

/**
 * Deletes the farmer, every record and every bill photo. Nothing is kept, so it cannot be undone.
 * `alongside` can write something else in the same step.
 */
export async function removeAccount(id, alongside = async () => {}) {
  const own = { farmerId: id };
  const photoKeys = async (client) =>
    (await client.purchase.findMany({ where: { ...own, photoKey: { not: null } }, select: { photoKey: true } })).map((p) => p.photoKey);
  // Files go first. If one cannot be deleted, the account stays and it can be tried again.
  const removed = new Set(await photoKeys(db));
  for (const key of removed) await removePhoto(key);
  const late = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id}::uuid FOR UPDATE`; // nothing new can be added from here on
    const keys = await photoKeys(tx);
    await tx.history.deleteMany({ where: own });
    await tx.helpRequest.deleteMany({ where: own });
    await tx.payment.deleteMany({ where: own });
    await tx.purchase.deleteMany({ where: own });
    await tx.farm.deleteMany({ where: own });
    await tx.shop.deleteMany({ where: own });
    const { count } = await tx.user.deleteMany({ where: { id } });
    if (count) await alongside(tx);
    return keys.filter((key) => !removed.has(key));
  }, { timeout: 30_000 });
  for (const key of late) await removePhoto(key).catch(console.error);
}
