// One product on a bill while it is being written: text as typed, turned into numbers only when saved.
import { useMemo } from 'react';
import { formatRupees, lineAmount, toPaise } from '@hishob/shared';
import { useLedger } from '../store/store';
import { choiceOf, NO_CHOICE, toShares } from './FarmChoice';

export const BLANK = { productName: '', category: null, quantity: '1', unit: 'BAG', price: '', ...NO_CHOICE };
export const plain = (paise) => formatRupees(paise, { symbol: false }).replace(/,/g, '');

export function amountOf(item) {
  const quantity = Number(item.quantity);
  const price = toPaise(item.price);
  return quantity > 0 && price ? lineAmount(quantity, price) : 0;
}

export const fromSaved = (i) => ({ productName: i.productName, category: i.category, quantity: String(i.quantity), unit: i.unit, price: plain(i.pricePaise), ...choiceOf(i) });

export function toSave({ price, quantity, farm, split, ...rest }) {
  const { shares, isShared } = toShares({ farm, split }, Number(quantity) || 0);
  return { ...rest, quantity: Number(quantity) || 0, pricePaise: toPaise(price) ?? 0, shares, isShared };
}

/** Everything bought before, newest first, with its last unit and price. */
export function useKnownProducts() {
  const { bills } = useLedger();
  return useMemo(() => {
    const seen = new Map();
    for (const b of bills) for (const i of b.items) {
      if (!seen.has(i.productName)) seen.set(i.productName, { productName: i.productName, category: i.category, unit: i.unit, price: plain(i.pricePaise) });
    }
    return [...seen.values()];
  }, [bills]);
}
