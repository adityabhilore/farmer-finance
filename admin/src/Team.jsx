import { useState } from 'react';
import { ADMIN_RIGHTS, changePasswordSchema, check, teamSchema } from '@hishob/shared';
import { api, changePassword } from './api.js';
import { useLoad } from './useLoad.js';
import { TemporaryPassword } from './FarmerForm.jsx';
import { Confirm, day, Field, Icon, Problem } from './ui.jsx';

export const RIGHTS = {
  TEAM: ['Main admin', 'Everything, also other admins, the activity list and deleting accounts.'],
  FARMERS: ['Farmers', 'Add farmers, correct details, reset passwords and pause accounts.'],
  HELP: ['Help requests', 'Read questions, see who asked, and answer. Look at records when the farmer allows it.'],
  MESSAGES: ['Messages', 'Send messages to farmers and stop them.'],
  SETTINGS: ['App settings, products and crops', 'Change what the app shows to everyone.'],
  REPORTS: ['Reports', 'See the charts, and download the lists they can see.'],
};
export const rightNames = (rights) => ADMIN_RIGHTS.filter((r) => rights.includes(r)).map((r) => RIGHTS[r][0]).join(', ');

function AdminForm({ start, onClose, onSaved }) {
  const [form, setForm] = useState({ name: start?.name ?? '', mobile: start?.mobile ?? '', rights: start?.rights ?? [] });
  const [errors, setErrors] = useState({});
  const change = (part) => { setForm({ ...form, ...part }); setErrors({}); };
  const main = form.rights.includes('TEAM');
  async function run() {
    const { data, errors: bad } = check(teamSchema, form);
    setErrors(bad ?? {});
    if (bad) throw new Error('Some details are missing or wrong.');
    try {
      onSaved(await api(start ? `/team/${start.id}` : '/team', { method: start ? 'PUT' : 'POST', body: data }), data);
    } catch (e) {
      setErrors(e.fields ?? {});
      throw e;
    }
  }
  const input = (key, label, extra) => <Field label={label} error={errors[key]}><input name={key} autoComplete="off" value={form[key]} aria-invalid={Boolean(errors[key])} onChange={(e) => change({ [key]: e.target.value })} className="field" {...extra} /></Field>;
  return (
    <Confirm title={start ? 'Change admin' : 'Add an admin'} action={start ? 'Save' : 'Add admin'} run={run} onClose={onClose}>
      <div className="space-y-4">
        {input('name', 'Name', { maxLength: 80 })}
        {input('mobile', 'Mobile number', { inputMode: 'tel', maxLength: 16 })}
        <fieldset className="space-y-1">
          <legend className="font-semibold">What they can do</legend>
          {ADMIN_RIGHTS.map((r) => (
            <label key={r} className="flex min-h-11 items-start gap-3 py-1">
              <input type="checkbox" name={r} className="mt-1 size-5 shrink-0 accent-pola" disabled={main && r !== 'TEAM'} checked={main || form.rights.includes(r)}
                onChange={(e) => change({ rights: r === 'TEAM' ? (e.target.checked ? ['TEAM'] : []) : e.target.checked ? [...form.rights, r] : form.rights.filter((x) => x !== r) })} />
              <span><b>{RIGHTS[r][0]}</b><span className="block leading-snug text-soft">{RIGHTS[r][1]}</span></span>
            </label>
          ))}
          {errors.rights && <Problem>Choose at least one.</Problem>}
        </fieldset>
      </div>
    </Confirm>
  );
}

export function Team({ me }) {
  const { data, error, setData } = useLoad('/team');
  const [open, setOpen] = useState(null); // { what: 'form' | 'reset' | 'status', admin }
  const [password, setPassword] = useState(null); // { name, value }
  const saved = (answer, sent) => {
    setData({ team: answer.team });
    if (answer.temporaryPassword) setPassword({ name: sent.name, value: answer.temporaryPassword });
  };
  const { what, admin } = open ?? {};
  const close = () => setOpen(null);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Admin team</h1>
          <p className="mt-2 max-w-2xl text-lg">Give each person their own login, so Activity shows who did what. Never share a password.</p>
        </div>
        <button className="btn btn-main" onClick={() => { setPassword(null); setOpen({ what: 'form' }); }}><Icon name="plus" />Add an admin</button>
      </div>
      <Problem>{error}</Problem>
      {password && <TemporaryPassword name={password.name}>{password.value}</TemporaryPassword>}
      {data && (
        <ul className="max-w-3xl space-y-4">
          {data.team.map((a) => (
            <li key={a.id} className={`border-l-8 bg-white p-5 ${a.isActive ? 'border-pola' : 'border-line'}`}>
              <h2 className="font-sans text-xl font-extrabold break-words">{a.name}{a.id === me.id && ' (you)'}</h2>
              <p className="tabular-nums">{a.mobile}</p>
              <p className="mt-1">Can use: {rightNames(a.rights) || 'nothing'}</p>
              <p className="text-soft">
                {a.isActive ? '' : 'Paused. '}{a.lastSeenAt ? `Last here on ${day(a.lastSeenAt)}.` : 'Never signed in.'}{a.mustChangePassword && ' Has a temporary password.'}
              </p>
              {a.id !== me.id && (
                <div className="mt-3 flex flex-wrap gap-3">
                  <button className="btn" onClick={() => setOpen({ what: 'form', admin: a })}>Change</button>
                  <button className="btn" onClick={() => setOpen({ what: 'reset', admin: a })}>Reset password</button>
                  <button className={`btn ${a.isActive ? 'btn-due' : ''}`} onClick={() => setOpen({ what: 'status', admin: a })}>{a.isActive ? 'Pause' : 'Turn on'}</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {what === 'form' && <AdminForm start={admin} onClose={close} onSaved={saved} />}
      {what === 'reset' && (
        <Confirm title="Reset password" action="Reset password" onClose={close} run={async () => { setPassword({ name: admin.name, value: (await api(`/team/${admin.id}/reset-password`, { method: 'POST' })).temporaryPassword }); }}>
          {admin.name} is signed out and gets a temporary password. They choose their own when they sign in.
        </Confirm>
      )}
      {what === 'status' && (
        <Confirm title={admin.isActive ? `Pause ${admin.name}` : `Turn on ${admin.name}`} action={admin.isActive ? 'Pause' : 'Turn on'} danger={admin.isActive} onClose={close}
          run={async () => setData(await api(`/team/${admin.id}/status`, { method: 'POST', body: { isActive: !admin.isActive } }))}>
          {admin.isActive ? 'They are signed out at once and cannot sign in. What they did stays in Activity.' : 'They can sign in again with the same password.'}
        </Confirm>
      )}
    </div>
  );
}

/** Also the only page an admin with a temporary password can open. */
export function MyPassword({ forced, onDone }) {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [state, setState] = useState('');
  async function submit(event) {
    event.preventDefault();
    const { data, errors: bad } = check(changePasswordSchema, form);
    setErrors(bad ?? {});
    setProblem('');
    if (bad) return;
    setState('busy');
    try {
      await changePassword(data);
      setForm({ currentPassword: '', newPassword: '' });
      setState('done');
      onDone?.();
    } catch (e) {
      setErrors(e.fields ?? {});
      setProblem(e.message);
      setState('');
    }
  }
  const input = (key, label, hint, autoComplete) => (
    <Field label={label} hint={hint} error={errors[key]}>
      <input type="password" name={key} autoComplete={autoComplete} value={form[key]} aria-invalid={Boolean(errors[key])} onChange={(e) => { setForm({ ...form, [key]: e.target.value }); setErrors({}); setState(''); }} className="field" />
    </Field>
  );
  return (
    <form noValidate onSubmit={submit} className="max-w-md space-y-5">
      <h1 className="text-4xl">{forced ? 'Choose your password' : 'My password'}</h1>
      {forced && <p className="text-lg">You signed in with a temporary password. Choose your own to open the panel.</p>}
      {input('currentPassword', forced ? 'Temporary password' : 'Current password', null, 'current-password')}
      {input('newPassword', 'New password', 'At least 8 letters or numbers.', 'new-password')}
      <Problem>{problem}</Problem>
      <button className="btn btn-main" disabled={state === 'busy'}>Save password</button>
      <p role="status" className="font-semibold text-paid">{state === 'done' && 'Saved. Other computers with your login are signed out.'}</p>
    </form>
  );
}
