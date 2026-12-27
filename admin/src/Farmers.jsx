import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api } from './api.js';
import { useLoad } from './useLoad.js';

const day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : 'Never');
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
      {error && <p role="alert" className="font-semibold text-due">{error}</p>}
      {data && (data.farmers.length ? (
        <div className="overflow-x-auto bg-white">
          <table className="w-full min-w-[46rem] text-left">
            <thead className="border-b-2 border-ink"><tr>{['Name', 'Mobile', 'Village', 'District', 'Last opened', 'Account'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {data.farmers.map((f) => (
                <tr key={f.id} className="border-b border-line hover:bg-leaf">
                  <td className="px-4 py-3"><Link to={`/farmers/${f.id}`} className="font-semibold text-vine underline underline-offset-4">{f.name}</Link></td>
                  <td className="px-4 py-3 tabular-nums">{f.mobile}</td>
                  <td className="px-4 py-3">{f.village}</td>
                  <td className="px-4 py-3">{f.district}</td>
                  <td className="px-4 py-3">{day(f.lastSeenAt)}</td>
                  <td className="px-4 py-3"><State on={f.isActive} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-lg">No farmer matches this search.</p>)}
      {data?.pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-4">
          <button className="btn" disabled={data.page <= 1} onClick={() => change('page', String(data.page - 1))}>Previous</button>
          <span>Page {data.page} of {data.pages}</span>
          <button className="btn" disabled={data.page >= data.pages} onClick={() => change('page', String(data.page + 1))}>Next</button>
        </nav>
      )}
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
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  if (error) return <p role="alert" className="font-semibold text-due">{error}</p>;
  if (!data) return <p>Loading</p>;
  const f = data.farmer;
  const ask = (name) => { setAction(name); setProblem(''); dialog.current.showModal(); };
  async function confirm() {
    setBusy(true);
    try {
      if (action === 'reset') setPassword((await api(`/farmers/${id}/reset-password`, { method: 'POST' })).temporaryPassword);
      else setData(await api(`/farmers/${id}/status`, { method: 'POST', body: { isActive: action === 'resume' } }));
      dialog.current.close();
    } catch (e) {
      setProblem(e.message);
    }
    setBusy(false);
  }
  const details = [['Mobile', f.mobile], ['Village', f.village], ['Taluka', f.taluka], ['District', f.district], ['State', f.state], ['Joined', day(f.createdAt)], ['Last opened', day(f.lastSeenAt)], ['Account', <State key="s" on={f.isActive} />]];
  return (
    <div className="space-y-8">
      <div>
        <Link to="/farmers" className="font-semibold text-vine underline underline-offset-4">All farmers</Link>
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
        <button className="btn" onClick={() => ask('reset')}>Reset password</button>
        {f.isActive ? <button className="btn btn-due" onClick={() => ask('pause')}>Pause account</button> : <button className="btn" onClick={() => ask('resume')}>Turn account on</button>}
      </div>
      <dialog ref={dialog} aria-labelledby="ask" className="m-auto w-full max-w-md rounded-lg p-7 text-ink backdrop:bg-ink/60">
        <h2 id="ask" className="text-2xl">{action && ACTIONS[action].title}</h2>
        <p className="mt-2 mb-5">{action && ACTIONS[action].text}</p>
        {problem && <p role="alert" className="mb-4 font-semibold text-due">{problem}</p>}
        <div className="flex flex-wrap gap-3">
          <button className={`btn ${action === 'pause' ? 'btn-due' : 'btn-main'}`} disabled={busy} onClick={confirm}>{action && ACTIONS[action].title}</button>
          <button className="btn border-transparent" onClick={() => dialog.current.close()}>Go back</button>
        </div>
      </dialog>
    </div>
  );
}
