// Reads all records of one farmer, in the shape that shared/src/ledger.js works with.
import { db } from './db.js';
import { takeTurns } from './turns.js';
import { farmView, paymentView, purchaseView, shopView } from './view.js';

export const ITEMS = { items: { include: { shares: true } } };

/** For every route that reads all of a farmer's records. */
export const inTurn = takeTurns(8);

export async function loadLedger(farmerId) {
  const [shops, purchases, payments] = await Promise.all([
    db.shop.findMany({ where: { farmerId }, orderBy: { createdAt: 'asc' } }),
    db.purchase.findMany({
      where: { farmerId }, include: ITEMS, orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
    }),
    db.payment.findMany({ where: { farmerId }, orderBy: [{ paidOn: 'desc' }, { createdAt: 'desc' }] }),
  ]);
  return [shops.map(shopView), purchases.map(purchaseView), payments.map(paymentView)];
}

export const loadFarms = async (farmerId) => (await db.farm.findMany({ where: { farmerId }, orderBy: { createdAt: 'asc' } })).map(farmView);
