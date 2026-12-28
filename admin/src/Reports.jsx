import { useState } from 'react';
import { mayDo } from '@hishob/shared';
import { download } from './api.js';
import { useLoad } from './useLoad.js';
import { Icon, Problem } from './ui.jsx';

const shortMonth = (month) => new Date(`${month}-15`).toLocaleDateString('en-IN', { month: 'short' });
const longMonth = (month) => new Date(`${month}-15`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const utc = { timeZone: 'UTC' };
const shortDay = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', ...utc });
const longDay = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', ...utc });

/** The smallest round number at or above the largest value, with a whole number halfway: 4, 6, 10, 20, 40, 60, 100 and so on. */
function roundTop(max) {
  const size = 10 ** Math.floor(Math.log10(Math.max(max, 4)));
  return [1, 2, 4, 6, 10].map((n) => n * size).find((n) => n >= max && n >= 4);
}

/** Columns over time. rows: [{ key, label, name, n }], oldest first. */
function Columns({ title, note, rows, unit }) {
  const amount = (n) => `${n} ${n === 1 ? unit : `${unit}s`}`;
  const [at, setAt] = useState(null);
  const top = roundTop(Math.max(...rows.map((r) => r.n)));
  const high = Math.max(...rows.map((r) => r.n));
  // A number on the highest column and on the newest one. The others are read by pointing at them, or in the table.
  const marked = new Set([rows.findIndex((r) => r.n === high), rows.length - 1]);
  // The newest column always has its name below it. A small screen shows half of the names.
  const every = Math.ceil(rows.length / 12);
  const fromNewest = (i) => rows.length - 1 - i;
  return (
    <section className="sheet">
      <h2 className="text-2xl">{title}</h2>
      <p className="text-soft">{note}</p>
      <div className="mt-8 flex gap-2" onMouseLeave={() => setAt(null)}>
        <div aria-hidden className="relative h-48 w-9 shrink-0 text-right text-soft tabular-nums">
          {[top, top / 2, 0].map((v) => <span key={v} className="absolute right-0 leading-none" style={{ bottom: `${(v / top) * 100}%`, transform: 'translateY(50%)' }}>{v}</span>)}
        </div>
        <div className="relative h-48 min-w-0 grow">
          {[0, 50, 100].map((p) => <span key={p} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ bottom: `${p}%` }} />)}
          <div className="absolute inset-0 flex">
            {rows.map((r, i) => (
              <button
                key={r.key} type="button" aria-label={`${r.name}: ${amount(r.n)}`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)}
                className="relative flex h-full min-w-0 flex-1 items-end justify-center"
              >
                {marked.has(i) && r.n > 0 && at !== i && <span className="absolute text-sm font-semibold" style={{ bottom: `calc(${(r.n / top) * 100}% + 2px)` }}>{r.n}</span>}
                <span className={`w-[70%] max-w-6 rounded-t ${at === i ? 'bg-night' : 'bg-pola'}`} style={{ height: `${(r.n / top) * 100}%` }} />
                {at === i && (
                  <span className={`pointer-events-none absolute z-10 w-max rounded-lg bg-ink px-3 py-2 text-left text-white ${i < rows.length / 3 ? 'left-0' : i > (rows.length * 2) / 3 ? 'right-0' : ''}`} style={{ bottom: `calc(${(r.n / top) * 100}% + 8px)` }}>
                    <b className="block text-lg leading-tight">{amount(r.n)}</b>{r.name}
                  </span>
                )}
                <span aria-hidden className={`absolute top-full pt-1 text-sm text-soft ${fromNewest(i) % (every * 2) ? 'max-sm:hidden' : ''}`}>{fromNewest(i) % every ? '' : r.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-9">
        <summary className="link cursor-pointer">Show as a table</summary>
        <table className="mt-2 text-left">
          <tbody>{rows.map((r) => <tr key={r.key} className="border-t border-line"><th scope="row" className="py-1 pr-8 font-normal">{r.name}</th><td className="text-right font-semibold tabular-nums">{r.n}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  );
}

const SHEETS = [
  ['farmers', 'FARMERS', 'All farmers', 'Name, mobile number, place, crop, language, when they joined and last opened the app.'],
  ['help', 'HELP', 'Help requests', 'Every question with its answer.'],
];

export function Reports({ me }) {
  const { data, error } = useLoad('/reports');
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  const sheets = SHEETS.filter(([, right]) => mayDo(me, right));
  async function get(name) {
    setBusy(name);
    setProblem('');
    try {
      await download(`/reports/${name}.csv`);
    } catch (e) {
      setProblem(e.message);
    }
    setBusy('');
  }
  const months = (rows) => rows.map((r) => ({ key: r.month, label: shortMonth(r.month), name: longMonth(r.month), n: r.n }));
  return (
    <div className="space-y-6">
      <h1 className="text-4xl">Reports</h1>
      <Problem>{error}</Problem>
      {data && (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Columns title="New farmers" note="In each of the last 12 months. Deleted accounts are not counted." unit="farmer" rows={months(data.joined)} />
          <Columns title="Bills added" note="In each of the last 12 months. Never whose or how much." unit="bill" rows={months(data.bills)} />
          <div className="xl:col-span-2">
            {data.used.length ? (
              <Columns title="Farmers who used the app" note={data.used.length < 30 ? `Each day since ${longDay(data.used[0].day)}, when counting started.` : 'On each of the last 30 days.'} unit="farmer"
                rows={data.used.map((r) => ({ key: r.day, label: shortDay(r.day), name: longDay(r.day), n: r.n }))} />
            ) : <section className="sheet"><h2 className="text-2xl">Farmers who used the app</h2><p>Counting starts when the first farmer opens the app.</p></section>}
          </div>
        </div>
      )}
      {sheets.length > 0 && (
        <section className="sheet">
          <h2 className="text-2xl">Lists for Excel</h2>
          <p className="mt-1">A list leaves this website with names and mobile numbers in it. Keep the file safe, and delete it when you are done. Each download is written down in Activity.</p>
          <ul className="mt-3">
            {sheets.map(([name, , title, text]) => (
              <li key={name} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3">
                <span className="min-w-0 basis-72 grow"><b>{title}</b><span className="block text-soft">{text}</span></span>
                <button className="btn" disabled={busy === name} onClick={() => get(name)}><Icon name="download" />Download<span className="sr-only"> {title}</span></button>
              </li>
            ))}
          </ul>
          <Problem>{problem}</Problem>
        </section>
      )}
    </div>
  );
}
