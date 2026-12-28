import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { dashboard, farmParts, formatRupees, NO_FARM, SHARED, shopSummaries, withBalances } from '@hishob/shared';
import { api } from './api.js';
import { useLoad } from './useLoad.js';
import { day, Pager, Problem, time } from './ui.jsx';

const UNITS = { BAG: 'bag', KG: 'kg', GRAM: 'gram', LITRE: 'litre', ML: 'ml', PACKET: 'packet', BOTTLE: 'bottle', PIECE: 'piece' };
/** 6 bags, 1 bag, 2.5 kg */
const amount = (n, unit) => `${n} ${UNITS[unit]}${n !== 1 && !['KG', 'ML'].includes(unit) ? 's' : ''}`;
const METHODS = { CASH: 'cash', UPI: 'UPI', BANK: 'bank', OTHER: 'another way' };
const PER_PAGE = 20;
const Cancelled = ({ of: { voidReason } }) => <span className="font-semibold text-due">Cancelled{voidReason && `: ${voidReason}`}</span>;

function Bill({ of: b, shop, farms, onPhoto }) {
  const farmName = (key) => (key === SHARED ? 'all farms' : key === NO_FARM ? 'products without a farm' : farms.get(key) ?? 'a farm');
  const given = b.voidedAt ? new Map() : farmParts(b).given;
  const paidFor = (p) => (given.get(p.id) ?? p.forFarms).map((u) => (u.key ? `${farmName(u.key)} ${formatRupees(u.amountPaise)}` : farmName(u))).join(', ');
  const farmNames = (item) => (item.isShared ? 'all farms' : item.shares.map((s) => `${farms.get(s.farmId) ?? 'a farm'} ${s.quantity}`).join(', '));
  return (
    <li className={`border-l-8 bg-white p-5 ${b.voidedAt ? 'border-line' : b.remainingPaise ? 'border-due' : 'border-paid'}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h3 className="text-xl font-extrabold break-words">{shop}</h3>
        <b className="text-xl tabular-nums">{formatRupees(b.totalPaise)}</b>
      </div>
      <p className="text-soft">{day(b.purchaseDate)}{b.billNumber && `, bill number ${b.billNumber}`}</p>
      {b.voidedAt ? <Cancelled of={b} /> : <p className={`font-semibold ${b.remainingPaise ? 'text-due' : 'text-paid'}`}>{b.remainingPaise ? `${formatRupees(b.remainingPaise)} left to pay` : 'Paid'}</p>}
      <ul className="mt-3">
        {b.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-4 border-t border-line py-2">
            <span className="min-w-0 break-words">{i.productName}<span className="block text-soft">{amount(i.quantity, i.unit)} at {formatRupees(i.pricePaise)}{farmNames(i) && `, for ${farmNames(i)}`}</span></span>
            <span className="tabular-nums">{formatRupees(i.amountPaise)}</span>
          </li>
        ))}
        {b.allPayments.map((p) => (
          <li key={p.id} className="flex justify-between gap-4 border-t border-line py-2">
            <span className="min-w-0 break-words">Paid by {METHODS[p.method]}<span className="block text-soft">{day(p.paidOn)}{p.forFarms.length > 0 && `, for ${paidFor(p)}`}{p.note && `, ${p.note}`}</span>{p.voidedAt && <Cancelled of={p} />}</span>
            <span className={`tabular-nums ${p.voidedAt ? 'text-soft line-through' : 'text-paid'}`}>{formatRupees(p.amountPaise)}</span>
          </li>
        ))}
      </ul>
      {b.notes && <p className="border-t border-line pt-2 break-words whitespace-pre-line">Note: {b.notes}</p>}
      {b.hasPhoto && <button className="btn mt-3" onClick={() => onPhoto(b)}>Open the bill {b.isPdf ? 'PDF' : 'photo'}</button>}
    </li>
  );
}

/** What the farmer sees in the app, to look at only. There is no button here that changes a record. */
export function Records() {
  const { id } = useParams();
  // Asked again every minute, so the records leave this screen soon after the farmer stops it.
  const [round, setRound] = useState(0);
  const { data, error } = useLoad(`/farmers/${id}/records?round=${round}`);
  const [shopId, setShopId] = useState('');
  const [page, setPage] = useState(1);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    const timer = setInterval(() => setRound((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, []);
  const back = <Link to={`/farmers/${id}`} className="link">Back to the farmer</Link>;
  if (error) return <div className="space-y-4">{back}<h1 className="text-4xl">Records are closed</h1><Problem>{error}</Problem></div>;
  if (!data) return <p>Loading</p>;

  async function openPhoto(bill) {
    setProblem('');
    const tab = window.open('', '_blank'); // opened at the click, because browsers block a page that opens later
    try {
      const { url } = await api(`/farmers/${id}/purchases/${bill.id}/photo`);
      if (tab) {
        tab.opener = null;
        tab.location.replace(url);
      } else setProblem('The browser blocked the new page. Allow it for this website and try again.');
    } catch (e) {
      tab?.close();
      setProblem(e.message);
    }
  }

  const { farmer, shops, purchases, payments } = data;
  const farms = new Map(data.farms.map((f) => [f.id, f.name]));
  const names = new Map(shops.map((s) => [s.id, s.name]));
  const balances = new Map(withBalances(purchases, payments).map((b) => [b.id, b]));
  const total = dashboard(shops, purchases, payments);
  const chosen = purchases.filter((b) => !shopId || b.shopId === shopId);
  const pages = Math.max(1, Math.ceil(chosen.length / PER_PAGE));
  const shown = chosen.slice((page - 1) * PER_PAGE, page * PER_PAGE)
    .map((b) => ({ ...b, ...balances.get(b.id), allPayments: payments.filter((p) => p.purchaseId === b.id).reverse() }));
  return (
    <div className="space-y-8">
      <div>
        {back}
        <h1 className="mt-2 text-4xl break-words">Records of {farmer.name}</h1>
        <p className="mt-3 max-w-2xl border-l-8 border-gulal bg-white p-4">
          {farmer.name} lets support look until {day(farmer.supportUntil)}, {time(farmer.supportUntil)}, and can see that you looked. You cannot change anything here: only the farmer can, in the app.
        </p>
      </div>
      <section className="max-w-3xl">
        <h2 className="text-2xl">{total.remainingPaise ? `${formatRupees(total.remainingPaise)} left to pay` : 'Nothing left to pay'}</h2>
        <p className="mb-3">Bought for {formatRupees(total.purchasedPaise)}, paid {formatRupees(total.paidPaise)}.</p>
        {shops.length > 0 && (
          <div className="overflow-x-auto bg-white">
            <table className="w-full text-left">
              <thead className="border-b-2 border-ink"><tr>{['Shop', 'Bought', 'Paid', 'Left'].map((h, i) => <th key={h} className={`px-4 py-2 font-semibold ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
              <tbody>
                {shopSummaries(shops, purchases, payments).map((s) => (
                  <tr key={s.id} className="border-b border-line">
                    <td className="px-4 py-2">{s.name}{s.archivedAt && <span className="text-soft"> (hidden)</span>}</td>
                    {[s.purchasedPaise, s.paidPaise, s.remainingPaise].map((v, i) => <td key={i} className={`px-4 py-2 text-right tabular-nums ${i === 2 && v ? 'font-semibold text-due' : ''}`}>{formatRupees(v)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="max-w-3xl space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-2xl">Bills ({chosen.length})</h2>
          {shops.length > 1 && (
            <label className="font-semibold">Shop
              <select value={shopId} onChange={(e) => { setShopId(e.target.value); setPage(1); }} className="field mt-1 font-normal">
                <option value="">All shops</option>{shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          )}
        </div>
        <Problem>{problem}</Problem>
        {shown.length ? <ul className="space-y-4">{shown.map((b) => <Bill key={b.id} of={b} shop={names.get(b.shopId)} farms={farms} onPhoto={openPhoto} />)}</ul> : <p>No bill is saved here yet. Entries that wait for internet are only on the farmer’s phone.</p>}
        <Pager page={page} pages={pages} onPage={setPage} />
      </section>
    </div>
  );
}
