import { useState } from 'react';
import { check, SETTINGS, settingsSchema } from '@hishob/shared';
import { api } from './api.js';
import { useLoad } from './useLoad.js';
import { Field, Icon, Problem } from './ui.jsx';

export const SETTING_NAMES = {
  supportPhone: 'Support phone', owner: 'Owner or company', contact: 'Contact', updated: 'Date of the policy', backupDays: 'Days backups are kept',
};
export const POLICY_FIELDS = SETTINGS.filter((key) => key !== 'supportPhone');

function SettingsForm({ saved, onSaved }) {
  const [form, setForm] = useState(saved);
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [state, setState] = useState(''); // '', 'saving' or 'saved'
  const changed = SETTINGS.some((key) => form[key].trim() !== saved[key]);
  const missing = POLICY_FIELDS.filter((key) => !saved[key]);

  async function save(event) {
    event.preventDefault();
    const { data, errors: bad } = check(settingsSchema, form);
    setErrors(bad ?? {});
    setProblem('');
    if (bad) return;
    setState('saving');
    try {
      const answer = await api('/settings', { method: 'PUT', body: data });
      setForm(answer.settings);
      onSaved(answer);
      setState('saved');
    } catch (e) {
      setErrors(e.fields ?? {});
      setProblem(e.message);
      setState('');
    }
  }
  const input = (key, hint, extra) => (
    <Field label={SETTING_NAMES[key]} hint={hint} error={errors[key]}>
      <input
        name={key} value={form[key]} aria-invalid={Boolean(errors[key])} className="field sm:max-w-sm" {...extra}
        onChange={(e) => { setForm({ ...form, [key]: e.target.value }); setState(''); }}
      />
    </Field>
  );
  return (
    <form noValidate onSubmit={save} className="max-w-3xl space-y-6">
      <section className="sheet space-y-5">
        <h2 className="text-2xl">Help for farmers</h2>
        {input('supportPhone', 'Farmers call this number from the sign-in page and from the settings in the app. Leave it empty to hide the call button.', { inputMode: 'tel', placeholder: '98765 43210', maxLength: 20 })}
      </section>
      <section className="sheet space-y-5">
        <div>
          <h2 className="text-2xl">Privacy policy</h2>
          <p className={`mt-1 font-semibold ${missing.length ? 'text-due' : 'text-paid'}`}>
            {missing.length ? 'Farmers still see “This is a draft”. Fill in all four to remove it.' : 'Complete. Farmers no longer see “This is a draft”.'}
          </p>
        </div>
        {input('owner', 'Who runs Hishob. Everyone can read this name.', { maxLength: 100 })}
        {input('contact', 'A public phone number or email address for questions and complaints.', { maxLength: 120 })}
        {input('updated', 'Change it whenever the policy changes.', { type: 'date' })}
        {input('backupDays', 'This only tells farmers. Your server must really delete old backups after this many days.', { inputMode: 'numeric', maxLength: 3 })}
        <p><a href="/privacy" target="_blank" rel="noreferrer" className="link">Open the privacy policy</a></p>
      </section>
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-4">
        <button className="btn btn-main" disabled={!changed || state === 'saving'}>Save settings</button>
        <p role="status" className="flex items-center gap-2 font-semibold text-paid">{state === 'saved' && <><Icon name="check" />Saved. Phones get it the next time the app opens with internet.</>}</p>
      </div>
    </form>
  );
}

export function Settings() {
  const { data, error, setData } = useLoad('/settings');
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl">App settings</h1>
        <p className="mt-2 max-w-2xl text-lg">Change these any time. The app does not need a new version.</p>
      </div>
      <Problem>{error}</Problem>
      {data && <SettingsForm saved={data.settings} onSaved={setData} />}
    </div>
  );
}
