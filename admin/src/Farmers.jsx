import { useEffect, useRef, useState } from 'react';
import { mayDo } from '@hishob/shared';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { api } from './api.js';
import { useLoad } from './useLoad.js';
import { FarmerForm, TemporaryPassword } from './FarmerForm.jsx';
import { Question } from './Help.jsx';
import { Confirm, day, Icon, letsUsLook, NAMES, Pager, Problem, time } from './ui.jsx';

const lastDay = (iso) => (iso ? day(iso) : 'Never');
const State = ({ on }) => <span className={`font-semibold ${on ? 'text-paid' : 'text-due'}`}>{on ? 'Active' : 'Paused'}</span>;

export function Farmers({ me }) {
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
  const sent = useRef(searched); // the last search this box put in the address
  useEffect(() => {
    if (searched === sent.current) return;
    sent.current = searched; // the address changed another way, such as the menu
    setTyped(searched);
  }, [searched]);
  useEffect(() => {
    const next = typed.trim();
    if (next === sent.current) return undefined;
    const timer = setTimeout(() => { sent.current = next; change('search', next); }, 300);
    return () => clearTimeout(timer);
  });
  const district = params.get('district');
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl">Farmers{data && ` (${data.total})`}</h1>
        {mayDo(me, 'FARMERS') && <Link to="/farmers/new" className="btn btn-main"><Icon name="plus" />Add a farmer</Link>}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grow font-semibold sm:max-w-sm">Search by name, mobile, village or taluka
          <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} className="field mt-1 font-normal" />
        </label>
        <label className="font-semibold">Account
          <select value={params.get('status') ?? ''} onChange={(e) => change('status', e.target.value)} className="field mt-1 font-normal">
            <option value="">All</option><option value="active">Active</option><option value="paused">Paused</option><option value="quiet">Not opened for 30 days</option>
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
  reset: { title: 'Reset password', text: 'Their old password stops working and they are signed out. You get a temporary password to tell them, and they must choose a new one before any record opens. They can see in the app that support did this.' },
  pause: { title: 'Pause account', text: 'They are signed out and cannot sign in until you turn the account on again. Their records are kept.' },
  resume: { title: 'Turn account on', text: 'They can sign in again with the same password.' },
};

export function Farmer({ me }) {
  const { id } = useParams();
  const go = useNavigate();
  const { data, error, setData } = useLoad(`/farmers/${id}`);
  const [action, setAction] = useState(null);
  const [password, setPassword] = useState('');
  const [editing, setEditing] = useState(false);
  const [typed, setTyped] = useState(''); // the mobile number, before deleting
  if (error) return <Problem>{error}</Problem>;
  if (!data) return <p>Loading</p>;
  const f = data.farmer;
  const update = ({ farmer }) => setData({ ...data, farmer });
  async function run() {
    if (action === 'reset') setPassword((await api(`/farmers/${id}/reset-password`, { method: 'POST' })).temporaryPassword);
    else update(await api(`/farmers/${id}/status`, { method: 'POST', body: { isActive: action === 'resume' } }));
  }
  const details = [
    ['Mobile', f.mobile], ['Village', f.village], ['Taluka', f.taluka], ['District', f.district], ['State', f.state], ['Main crop', NAMES[f.crop]],
    ['Language', NAMES[f.language]], ['Joined', day(f.createdAt)], ['Last opened', lastDay(f.lastSeenAt)], ['Account', <State key="s" on={f.isActive} />],
  ];
  return (
    <div className="space-y-8">
      <div>
        <Link to="/farmers" className="link">All farmers</Link>
        <h1 className="mt-2 text-4xl break-words">{f.name}</h1>
        {f.mustChangePassword && <p className="mt-2 text-lg">They have a temporary password and have not chosen their own yet.</p>}
      </div>
      {editing ? (
        <section className="space-y-3">
          <p className="max-w-2xl">Only correct what the farmer asked for. They see each change in the app. A new mobile number is also their new sign-in number.</p>
          <FarmerForm start={f} action="Save details" save={async (body) => { update(await api(`/farmers/${id}`, { method: 'PUT', body })); setEditing(false); }}>
            <button type="button" className="btn btn-plain" onClick={() => setEditing(false)}>Go back</button>
          </FarmerForm>
        </section>
      ) : (
        <>
          <dl className="grid max-w-3xl gap-x-10 sm:grid-cols-2">
            {details.map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b border-line py-3"><dt className="text-soft">{label}</dt><dd className="min-w-0 font-semibold break-words">{value}</dd></div>)}
          </dl>
          {password && <TemporaryPassword name={f.name}>{password}</TemporaryPassword>}
          {mayDo(me, 'FARMERS') && (
            <div className="flex flex-wrap gap-3">
              <button className="btn btn-main" onClick={() => setEditing(true)}>Correct details</button>
              <button className="btn" onClick={() => setAction('reset')}>Reset password</button>
              {f.isActive ? <button className="btn btn-due" onClick={() => setAction('pause')}>Pause account</button> : <button className="btn" onClick={() => setAction('resume')}>Turn account on</button>}
            </div>
          )}
          {data.help.length > 0 && (
            <section className="max-w-3xl">
              <h2 className="mb-3 text-2xl">Help requests</h2>
              <ul className="space-y-4">{data.help.map((h) => <Question key={h.id} of={h} />)}</ul>
              {data.help.some((h) => !h.doneAt) && mayDo(me, 'HELP') && <p className="mt-3"><Link to="/help" className="link">Answer in help requests</Link></p>}
            </section>
          )}
          <section className="max-w-2xl">
            <h2 className="text-2xl">Shops, bills and amounts</h2>
            {letsUsLook(f) ? (
              <>
                <p className="mt-1 mb-3">{f.name} lets support look at them until {day(f.supportUntil)}, {time(f.supportUntil)}. {!mayDo(me, 'HELP') && 'Only an admin who answers help requests can open them.'}</p>
                {mayDo(me, 'HELP') && <Link to={`/farmers/${id}/records`} className="btn btn-main">See records</Link>}
              </>
            ) : <p className="mt-1">They belong to the farmer and are closed. If you need them to help, ask the farmer to open Settings in the app and tap “Let support see my records”. That opens them for 24 hours.</p>}
          </section>
          {mayDo(me) && (
            <section className="max-w-3xl border-t border-line pt-6">
              <h2 className="text-2xl">Delete account</h2>
              <p className="mt-1 mb-3">Only when the farmer asks for it. They can also do it themselves, in the app or on the website.</p>
              <button className="btn btn-due" onClick={() => { setTyped(''); setAction('delete'); }}>Delete account</button>
            </section>
          )}
        </>
      )}
      {action === 'delete' ? (
        <Confirm title="Delete account" action="Delete forever" danger onClose={() => setAction(null)}
          run={async () => { await api(`/farmers/${id}/delete`, { method: 'POST', body: { mobile: typed } }); go('/farmers'); }}>
          <p>This deletes {f.name} with every shop, bill, payment and photo. <b>Nobody can bring it back.</b> Ask the farmer first if they wrote down what they still have to pay.</p>
          <p className="mt-3">If Hishob is still on their phone, they must sign out there too.</p>
          <label className="mt-4 block font-semibold">Type their mobile number to delete
            <input name="confirm" inputMode="tel" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className="field mt-1 font-normal" />
          </label>
        </Confirm>
      ) : action && <Confirm title={ACTIONS[action].title} action={ACTIONS[action].title} danger={action === 'pause'} run={run} onClose={() => setAction(null)}>{ACTIONS[action].text}</Confirm>}
    </div>
  );
}
