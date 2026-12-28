import { useState } from 'react';
import { mayDo } from '@hishob/shared';
import { download } from './api.js';
import { useLoad } from './useLoad.js';
import { Columns, Joined, monthColumns, Used } from './Chart.jsx';
import { Icon, Problem } from './ui.jsx';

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
  return (
    <div className="space-y-6">
      <h1 className="text-4xl">Reports</h1>
      <Problem>{error}</Problem>
      {data && (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Joined rows={data.joined} />
          <Columns title="Bills added" note="In each of the last 12 months. Never whose or how much." unit="bill" rows={monthColumns(data.bills)} />
          <div className="xl:col-span-2"><Used rows={data.used} /></div>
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
