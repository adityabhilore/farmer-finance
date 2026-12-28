import { useState } from 'react';
import { Link } from 'react-router';
import { check, CROPS, farmerSchema, LANGUAGES } from '@hishob/shared';
import { api } from './api.js';
import { useLoad } from './useLoad.js';
import { Field, NAMES, Problem } from './ui.jsx';

const LABELS = { name: 'Full name', mobile: 'Mobile number', village: 'Village', taluka: 'Taluka', district: 'District', state: 'State' };
const EMPTY = { name: '', mobile: '', village: '', taluka: '', district: '', state: 'Maharashtra', crop: 'grape', language: 'mr' };

/** The details of a farmer. `save` gets the checked details and may throw. */
export function FarmerForm({ start = EMPTY, action, save, children }) {
  const [form, setForm] = useState(() => Object.fromEntries(Object.keys(EMPTY).map((key) => [key, start[key]])));
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const overview = useLoad('/overview');
  const districts = [...new Set(overview.data?.districts.map((d) => d.district) ?? [])];
  async function submit(event) {
    event.preventDefault();
    const { data, errors: bad } = check(farmerSchema, form);
    setErrors(bad ?? {});
    setProblem('');
    if (bad) return;
    setBusy(true);
    try {
      await save(data);
    } catch (e) {
      setErrors(e.fields ?? {});
      setProblem(e.message);
      setBusy(false);
    }
  }
  const control = (key) => ({
    name: key, value: form[key], className: 'field', 'aria-invalid': Boolean(errors[key]),
    onChange: (e) => { setForm({ ...form, [key]: e.target.value }); setErrors({}); setProblem(''); },
  });
  const choice = (key, label, values) => (
    <Field label={label}><select {...control(key)}>{values.map((v) => <option key={v} value={v}>{NAMES[v]}</option>)}</select></Field>
  );
  return (
    <form noValidate onSubmit={submit} className="sheet max-w-3xl space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        {Object.entries(LABELS).map(([key, label]) => (
          <Field key={key} label={label} error={errors[key]}>
            <input {...control(key)} maxLength={80} autoComplete="off" {...(key === 'mobile' && { inputMode: 'tel' })} {...(key === 'district' && { list: 'districts' })} />
          </Field>
        ))}
        {choice('crop', 'Main crop', CROPS)}
        {choice('language', 'Language of the app', LANGUAGES)}
      </div>
      <datalist id="districts">{districts.map((d) => <option key={d} value={d} />)}</datalist>
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap gap-3"><button className="btn btn-main" disabled={busy}>{action}</button>{children}</div>
    </form>
  );
}

export function TemporaryPassword({ name, children }) {
  return (
    <div role="status" className="max-w-xl border-l-8 border-paid bg-white p-5">
      <p className="font-semibold">Temporary password for {name}</p>
      <p className="my-1 font-sign text-4xl tracking-wider">{children}</p>
      <p>Tell it to them now. It is not shown again after you leave this page.</p>
    </div>
  );
}

export function AddFarmer() {
  const [added, setAdded] = useState(null);
  return (
    <div className="space-y-6">
      <div>
        <Link to="/farmers" className="link">All farmers</Link>
        <h1 className="mt-2 text-4xl">{added ? 'Farmer added' : 'Add a farmer'}</h1>
        <p className="mt-2 max-w-2xl text-lg">
          {added ? `${added.farmer.name} signs in to the app with ${added.farmer.mobile} and this password, and then chooses their own password.` : 'Only add a farmer who asked you to. They get a temporary password and choose their own when they sign in.'}
        </p>
      </div>
      {added ? (
        <>
          <TemporaryPassword name={added.farmer.name}>{added.temporaryPassword}</TemporaryPassword>
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-main" onClick={() => setAdded(null)}>Add another farmer</button>
            <Link to={`/farmers/${added.farmer.id}`} className="btn">Open this farmer</Link>
          </div>
        </>
      ) : <FarmerForm action="Add farmer" save={async (body) => setAdded(await api('/farmers', { method: 'POST', body }))} />}
    </div>
  );
}
