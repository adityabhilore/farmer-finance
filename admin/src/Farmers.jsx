import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api } from './api.js';
import { useLoad } from './useLoad.js';
import { Confirm, day, Pager, Problem } from './ui.jsx';

const lastDay = (iso) => (iso ? day(iso) : 'Never');
const State = ({ on }) => <span className={`font-semibold ${on ? 'text-paid' : 'text-due'}`}>{on ? 'Active' : 'Paused'}</span>;

export function Farmers() {
  const [params, setParams] = useSearchParams();
  const [typed, setTyped] = useState(params.get('search') ?? '');
  const { data, error } = useLoad(`/farmers?${params}`);
  const change = (key, value) =>
    setParams((old) => {
      const next = new URLSearchParams(old);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== 'page') next.delete('page');
      return next;
    }, { replace: true });
  const searched = params.get('search') ?? '';
  useEffect(() => {
    if (typed.trim() === searched) return undefined;
    const timer = setTimeout(() => change('search', typed.trim()), 300);
    return () => clearTimeout(timer);
  });
  const district = params.get('district');
  return (
    <div className="space-y-5">
      <h1 className="text-4xl">Farmers{data && ` (${data.total})`}</h1>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grow font-semibold sm:max-w-sm">Search by name, mobile, village or taluka
          <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} className="field mt-1 font-normal" />
        </label>
        <label className="font-semibold">Account
          <select value={params.get('status') ?? ''} onChange={(e) => change('status', e.target.value)} className="field mt-1 font-normal">
            <option value="">All</option><option value="active">Active</option><option value="paused">Paused</option>
          </select>
        </label>
        {district && <button className="btn" onClick={() => change('district', '')}>Only {district}: show all districts</button>}
      </div>
      <Problem>{error}</Problem>
      {data && (data.farmers.length ? (
        <div className="overflow-x-auto bg-white">
          <table className="w-full min-w-[46rem] text-left">
            <thead className="border-b-2 border-ink"><tr>{['Name', 'Mobile', 'Village', 'District', 'Last opened', 'Account'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {data.farmers.map((f) => (
                <tr key={f.id} className="border-b border-line hover:bg-page">
                  <td className="px-4 py-3"><Link to={`/farmers/${f.id}`} className="link">{f.name}</Link></td>
                  <td className="px-4 py-3 tabular-nums">{f.mobile}</td>
                  <td className="px-4 py-3">{f.village}</td>
                  <td className="px-4 py-3">{f.district}</td>
                  <td className="px-4 py-3">{lastDay(f.lastSeenAt)}</td>
                  <td className="px-4 py-3"><State on={f.isActive} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-lg">No farmer matches this search.</p>)}
      {data && <Pager {...data} onPage={(page) => change('page', String(page))} />}
    </div>
  );
}

const ACTIONS = {
  reset: { title: 'Reset password', text: 'Their old password stops working and they are signed out. You get a temporary password to tell them, and they must choose a new one before any record opens. The reset appears in their history.' },
  pause: { title: 'Pause account', text: 'They are signed out and cannot sign in until you turn the account on again. Their records are kept.' },
  resume: { title: 'Turn account on', text: 'They can sign in again with the same password.' },
};

export function Farmer() {
  const { id } = useParams();
  const { data, error, setData } = useLoad(`/farmers/${id}`);
  const [action, setAction] = useState(null);
  const [password, setPassword] = useState('');
  if (error) return <Problem>{error}</Problem>;
  if (!data) return <p>Loading</p>;
  const f = data.farmer;
  async function run() {
    if (action === 'reset') setPassword((await api(`/farmers/${id}/reset-password`, { method: 'POST' })).temporaryPassword);
    else setData(await api(`/farmers/${id}/status`, { method: 'POST', body: { isActive: action === 'resume' } }));
  }
  const details = [['Mobile', f.mobile], ['Village', f.village], ['Taluka', f.taluka], ['District', f.district], ['State', f.state], ['Joined', day(f.createdAt)], ['Last opened', lastDay(f.lastSeenAt)], ['Account', <State key="s" on={f.isActive} />]];
  return (
    <div className="space-y-8">
      <div>
        <Link to="/farmers" className="link">All farmers</Link>
        <h1 className="mt-2 text-4xl">{f.name}</h1>
      </div>
      <dl className="grid max-w-3xl gap-x-10 sm:grid-cols-2">
        {details.map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b border-line py-3"><dt className="text-soft">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
      </dl>
      <p className="max-w-2xl text-soft">Shops, bills and amounts belong to the farmer. They are not shown to admins.</p>
      {password && (
        <div role="status" className="max-w-xl border-l-8 border-paid bg-white p-5">
          <p className="font-semibold">Temporary password for {f.name}</p>
          <p className="my-1 font-sign text-4xl tracking-wider">{password}</p>
          <p>Tell it to them now. It is not shown again after you leave this page.</p>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <button className="btn" onClick={() => setAction('reset')}>Reset password</button>
        {f.isActive ? <button className="btn btn-due" onClick={() => setAction('pause')}>Pause account</button> : <button className="btn" onClick={() => setAction('resume')}>Turn account on</button>}
      </div>
      {action && <Confirm title={ACTIONS[action].title} action={ACTIONS[action].title} danger={action === 'pause'} run={run} onClose={() => setAction(null)}>{ACTIONS[action].text}</Confirm>}
    </div>
  );
}
