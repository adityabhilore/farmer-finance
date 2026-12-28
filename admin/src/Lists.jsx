import { useState } from 'react';
import { CATEGORIES, check, CROPS, itemName, listItemSchema } from '@hishob/shared';
import { api } from './api.js';
import { useLoad } from './useLoad.js';
import { Confirm, Field, Icon, NAMES, Problem } from './ui.jsx';

const KINDS = { FERTILIZER: 'Fertilizer', PESTICIDE: 'Pesticide', INSECTICIDE: 'Insect spray', FUNGICIDE: 'Fungus spray', HERBICIDE: 'Weed killer', SEED: 'Seeds', EQUIPMENT: 'Tools and pipes', OTHER: 'Other' };
const MEDICINES = ['PESTICIDE', 'INSECTICIDE', 'FUNGICIDE', 'HERBICIDE'];

/** Adds a name, or changes one. */
function NameForm({ start, title, onClose, onSaved }) {
  const [form, setForm] = useState({ mr: start.mr ?? '', hi: start.hi ?? '', en: start.en ?? '' });
  const [errors, setErrors] = useState({});
  async function run() {
    const { data, errors: bad } = check(listItemSchema, { ...form, kind: start.kind, category: start.category });
    setErrors(bad ?? {});
    if (bad) throw new Error('Some details are missing or wrong.');
    onSaved(await api(start.id ? `/lists/${start.id}` : '/lists', { method: start.id ? 'PUT' : 'POST', body: data }));
  }
  return (
    <Confirm title={title} action="Save" run={run} onClose={onClose}>
      <div className="space-y-4">
        {MEDICINES.includes(start.category) && <p className="font-semibold text-due">Farmers should copy the name of a medicine from its packet. Add one here only if you are sure of the exact name.</p>}
        {[['mr', 'Marathi'], ['hi', 'Hindi'], ['en', 'English']].map(([key, name]) => (
          <Field key={key} label={`Name in ${name}`} hint={key === 'mr' ? null : 'If empty, the Marathi name is shown.'} error={errors[key]}>
            <input name={key} lang={key} maxLength={60} value={form[key]} aria-invalid={Boolean(errors[key])} onChange={(e) => { setForm({ ...form, [key]: e.target.value }); setErrors({}); }} className="field" />
          </Field>
        ))}
      </div>
    </Confirm>
  );
}

function Names({ title, note, items, onAdd, onEdit, onHide, children }) {
  return (
    <section className="sheet">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">{title}</h2>
        <button className="btn" onClick={onAdd}><Icon name="plus" />Add<span className="sr-only"> to {title}</span></button>
      </div>
      {note && <p className="mt-1 text-soft">{note}</p>}
      {children}
      {items.length > 0 && (
        <ul className="mt-3">
          {items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-2">
              <span className={`min-w-0 grow basis-60 break-words ${i.hiddenAt ? 'text-soft' : ''}`}>
                <b>{i.mr}</b>{i.hiddenAt && ' (hidden)'}<span className="block text-soft">{[...new Set([itemName(i, 'hi'), itemName(i, 'en')])].filter((name) => name !== i.mr).join(', ')}</span>
              </span>
              <span className="flex gap-1">
                <button className="btn btn-plain" onClick={() => onEdit(i)}>Change<span className="sr-only"> {i.mr}</span></button>
                <button className="btn btn-plain" onClick={() => onHide(i)}>{i.hiddenAt ? 'Show' : 'Hide'}<span className="sr-only"> {i.mr}</span></button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Lists() {
  const { data, error, setData } = useLoad('/lists');
  const [form, setForm] = useState(null);
  const [problem, setProblem] = useState('');
  const hide = async (item) => {
    setProblem('');
    try {
      setData(await api(`/lists/${item.id}/hidden`, { method: 'POST', body: { hidden: !item.hiddenAt } }));
    } catch (e) {
      setProblem(e.message);
    }
  };
  const block = (title, kind, category, extra = {}) => (
    <Names
      key={category ?? kind} title={title} items={data.items.filter((i) => i.kind === kind && i.category === category)} {...extra}
      onAdd={() => setForm({ title: `Add to ${title.toLowerCase()}`, start: { kind, category } })} onEdit={(start) => setForm({ title: 'Change name', start })} onHide={hide}
    />
  );
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl">Products and crops</h1>
        <p className="mt-2 max-w-2xl text-lg">These names appear as buttons in the app, so farmers type less. A change never touches a bill that is already saved.</p>
      </div>
      <Problem>{error || problem}</Problem>
      {data && (
        <div className="max-w-3xl space-y-6">
          {block('Farm crops', 'CROP', null, {
            note: 'Farmers choose from these when they add a farm. Crops that you add are shown with the picture of a plant.',
            children: <p className="mt-3 border-t border-line pt-2 text-soft">Always in the app, with their own pictures: {CROPS.map((c) => NAMES[c]).join(', ')}.</p>,
          })}
          <p className="pt-2 text-lg">The app shows up to 8 product names at a time: first the ones this farmer bought before, then yours. Typing a letter finds the others.</p>
          {CATEGORIES.map((c) => block(KINDS[c], 'PRODUCT', c))}
        </div>
      )}
      {form && <NameForm {...form} onClose={() => setForm(null)} onSaved={setData} />}
    </div>
  );
}
