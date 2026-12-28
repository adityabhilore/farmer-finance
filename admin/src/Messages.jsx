import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { check, CROPS, LANGUAGES, noticeLanguage, noticeSchema, todayIST } from '@hishob/shared';
import { api } from './api.js';
import { useLoad } from './useLoad.js';
import { Confirm, day, farmers, Field, Icon, NAMES, Pager, Problem, wrong } from './ui.jsx';

/** "Nashik, Sangli. Onion. Marathi." or "All farmers" */
function audienceWords({ districts, crops, languages }) {
  const parts = [districts, crops.map((c) => NAMES[c]), languages.map((l) => NAMES[l])].filter((list) => list.length);
  return parts.length ? `Only ${parts.map((list) => list.join(' or ')).join(', ')}` : 'All farmers';
}

export function Messages() {
  const [page, setPage] = useState(1);
  const [round, setRound] = useState(0);
  const { data, error } = useLoad(`/notices?page=${page}&round=${round}`);
  const [stopping, setStopping] = useState(null);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Messages</h1>
          <p className="mt-2 max-w-2xl text-lg">A message appears on the home screen of the app until the farmer closes it or it ends.</p>
        </div>
        <Link to="/messages/new" className="btn btn-main"><Icon name="plus" />Write a message</Link>
      </div>
      <Problem>{error}</Problem>
      {data && !data.notices.length && <p className="text-lg">No message has been sent yet.</p>}
      {data?.notices.length > 0 && (
        <ul className="max-w-4xl space-y-4">
          {data.notices.map((n) => {
            const on = !n.stoppedAt && n.endsOn >= data.today;
            const { title, text } = n.texts[noticeLanguage(n.texts, 'mr')];
            return (
              <li key={n.id} className={`border-l-8 bg-white p-5 sm:flex sm:items-start sm:justify-between sm:gap-6 ${on ? 'border-paid' : 'border-line'}`}>
                <div className="min-w-0">
                  <p className={`font-semibold ${on ? 'text-paid' : 'text-soft'}`}>
                    {on ? `Showing until ${day(n.endsOn)}` : n.stoppedAt ? `Stopped on ${day(n.stoppedAt)}` : `Ended on ${day(n.endsOn)}`}
                  </p>
                  <h2 className="mt-1 font-sans text-xl font-extrabold break-words">{title}</h2>
                  <p className="break-words whitespace-pre-line">{text}</p>
                  <p className="mt-2 text-soft">
                    {audienceWords(n)}{on && `, ${farmers(n.farmers)}`}. Written in {LANGUAGES.filter((l) => n.texts[l]).map((l) => NAMES[l]).join(', ')}. Sent on {day(n.createdAt)}.
                  </p>
                </div>
                {on && <button className="btn btn-due mt-4 shrink-0 sm:mt-0" onClick={() => setStopping(n)}>Stop message</button>}
              </li>
            );
          })}
        </ul>
      )}
      {data && <Pager {...data} onPage={setPage} />}
      {stopping && (
        <Confirm title="Stop message" action="Stop message" danger onClose={() => setStopping(null)}
          run={async () => { await api(`/notices/${stopping.id}/stop`, { method: 'POST' }); setRound(round + 1); }}>
          Phones remove it the next time the app opens with internet. To show it again, write a new message.
        </Confirm>
      )}
    </div>
  );
}

function Pick({ legend, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto p-1">
        {options.map(([key, name]) => (
          <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border-[1.5px] border-line bg-white px-3 has-checked:border-pola has-checked:bg-pola has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-gulal">
            <input type="checkbox" className="sr-only" checked={value.includes(key)} onChange={(e) => onChange(e.target.checked ? [...value, key] : value.filter((v) => v !== key))} />
            {value.includes(key) && <Icon name="check" size={18} />}{name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const APP = { mr: ['हिशोबकडून निरोप', 'ठीक आहे, वाचले'], hi: ['हिशोब की ओर से संदेश', 'ठीक है, पढ़ लिया'], en: ['Message from Hishob', 'OK, I read it'] };
/** The message as it looks on the home screen of the app. */
function Phone({ language, title, text }) {
  const [from, read] = APP[language];
  return (
    <div className="mx-auto w-full max-w-80 overflow-hidden rounded-[2rem] border-8 border-ink bg-white" lang={language}>
      <div aria-hidden className="h-14 bg-sun" /><div aria-hidden className="cloth-edge" />
      <div className="p-4 pb-14">
        <div className="overflow-hidden rounded-2xl bg-pola text-white">
          <div aria-hidden className="cloth-edge" />
          <div className="p-4 pt-2">
            <p className="flex items-center gap-2 font-semibold"><Icon name="messages" size={20} />{from}</p>
            <p className="mt-1 text-xl leading-snug font-extrabold break-words text-amount">{title || '…'}</p>
            <p className="mt-1 break-words whitespace-pre-line">{text || '…'}</p>
            <p className="mt-4 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-sun font-semibold text-ink"><Icon name="check" size={20} />{read}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

const EMPTY = { title: '', text: '' };
export function NewMessage() {
  const go = useNavigate();
  const overview = useLoad('/overview');
  const [id] = useState(() => crypto.randomUUID()); // sending twice by accident saves it once
  const [texts, setTexts] = useState({ mr: EMPTY, hi: EMPTY, en: EMPTY });
  const [language, setLanguage] = useState('mr');
  const [some, setSome] = useState(false);
  const [audience, setAudience] = useState({ districts: [], crops: [], languages: [] });
  const [endsOn, setEndsOn] = useState(() => todayIST(new Date(Date.now() + 7 * 86400_000)));
  const [errors, setErrors] = useState({});
  const [ready, setReady] = useState(null); // the checked message, while asking to send it
  const [count, setCount] = useState(null);

  const chosen = some ? audience : { districts: [], crops: [], languages: [] };
  const key = JSON.stringify(chosen);
  useEffect(() => {
    const controller = new AbortController();
    setCount(null);
    const timer = setTimeout(() => {
      api('/notices/audience', { method: 'POST', body: JSON.parse(key), signal: controller.signal }).then((a) => setCount(a.farmers), () => {});
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key]);

  const written = (l) => texts[l].title.trim() || texts[l].text.trim();
  const filled = Object.fromEntries(LANGUAGES.filter(written).map((l) => [l, texts[l]]));
  const shown = noticeLanguage(filled, language) ?? language;
  const readers = chosen.languages.length ? chosen.languages : LANGUAGES;
  const without = readers.filter((l) => !filled[l]);
  const names = [...new Set(overview.data?.districts.map((d) => d.district) ?? [])];

  function review(event) {
    event.preventDefault();
    const { data, errors: bad } = check(noticeSchema, { id, ...chosen, texts: filled, endsOn });
    const found = { ...bad, ...(!bad?.endsOn && endsOn < todayIST() && { endsOn: 'pastDate' }), ...(some && !Object.values(chosen).flat().length && { audience: true }) };
    setErrors(found);
    const place = LANGUAGES.find((l) => found[`texts.${l}.title`] || found[`texts.${l}.text`]);
    if (place) setLanguage(place);
    if (!Object.keys(found).length) setReady(data);
  }
  async function send() {
    try {
      await api('/notices', { method: 'POST', body: ready });
    } catch (e) {
      if (e.code !== 'ALREADY_SAVED') throw e; // it arrived the first time, only the answer was lost
    }
    go('/messages');
  }
  const type = (part) => (e) => { setTexts({ ...texts, [language]: { ...texts[language], [part]: e.target.value } }); setErrors({}); };
  const choose = (change) => { setAudience({ ...audience, ...change }); setErrors({}); };
  const part = (name) => ({ value: texts[language][name], onChange: type(name), lang: language, 'aria-invalid': Boolean(errors[`texts.${language}.${name}`]) });
  return (
    <div className="space-y-6">
      <div>
        <Link to="/messages" className="link">All messages</Link>
        <h1 className="mt-2 text-4xl">Write a message</h1>
      </div>
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form noValidate onSubmit={review} className="min-w-0 space-y-6">
          <section className="sheet space-y-5">
            <h2 className="text-2xl">Words</h2>
            <div role="group" aria-label="Language" className="flex flex-wrap gap-2">
              {LANGUAGES.map((l) => (
                <button key={l} type="button" aria-pressed={l === language} onClick={() => setLanguage(l)} className={`flex min-h-11 items-center gap-2 rounded-lg px-4 font-semibold ${l === language ? 'bg-pola text-white' : 'bg-page text-pola hover:bg-line'}`}>
                  {NAMES[l]}{texts[l].title.trim() && texts[l].text.trim() && <><Icon name="check" size={18} /><span className="sr-only">written</span></>}
                </button>
              ))}
            </div>
            <Field label={`Title in ${NAMES[language]}`} error={errors[`texts.${language}.title`]}><input name="title" maxLength={80} className="field" {...part('title')} /></Field>
            <Field label={`Message in ${NAMES[language]}`} error={errors[`texts.${language}.text`]}><textarea name="text" rows={5} maxLength={500} className="field py-2" {...part('text')} /></Field>
            <p className="text-soft">Do not write anyone’s password or money details here.</p>
            <Problem>{wrong(errors.texts)}</Problem>
          </section>
          <section className="sheet space-y-5">
            <h2 className="text-2xl">Who gets it</h2>
            <div className="flex flex-wrap gap-x-8 gap-y-2">
              {[[false, 'All farmers'], [true, 'Only some farmers']].map(([value, name]) => (
                <label key={name} className="flex min-h-11 items-center gap-3 font-semibold"><input type="radio" name="who" className="size-5 accent-pola" checked={some === value} onChange={() => { setSome(value); setErrors({}); }} />{name}</label>
              ))}
            </div>
            {some && (
              <>
                <Problem>{overview.error}</Problem>
                <Pick legend="District" options={names.map((d) => [d, d])} value={audience.districts} onChange={(districts) => choose({ districts })} />
                <Pick legend="Main crop" options={CROPS.map((c) => [c, NAMES[c]])} value={audience.crops} onChange={(crops) => choose({ crops })} />
                <Pick legend="Language of the app" options={LANGUAGES.map((l) => [l, NAMES[l]])} value={audience.languages} onChange={(languages) => choose({ languages })} />
                {errors.audience && <Problem>Choose at least one, or send it to all farmers.</Problem>}
              </>
            )}
            <p role="status" className="text-lg"><b>{count === null ? 'Counting farmers' : farmers(count)}</b>{count !== null && ' will get it.'}</p>
          </section>
          <section className="sheet">
            <Field label="Last day" hint="The message disappears from phones after this day." error={errors.endsOn}>
              <input type="date" name="endsOn" value={endsOn} min={todayIST()} aria-invalid={Boolean(errors.endsOn)} onChange={(e) => { setEndsOn(e.target.value); setErrors({}); }} className="field sm:max-w-52" />
            </Field>
          </section>
          <button className="btn btn-main">Send message</button>
        </form>
        <aside className="xl:sticky xl:top-8">
          <h2 className="mb-3 text-center text-2xl">On the phone</h2>
          <Phone language={language} {...(filled[shown] ?? EMPTY)} />
          {shown !== language && <p className="mx-auto mt-3 max-w-80 text-soft">Nothing is written in {NAMES[language]}, so these farmers read the {NAMES[shown]} words.</p>}
        </aside>
      </div>
      {ready && (
        <Confirm title="Send message" action="Send message" run={send} onClose={() => setReady(null)}>
          <p>{count === null ? 'The chosen farmers' : farmers(count)} will see it on the home screen until {day(endsOn)}, the next time the app opens with internet.</p>
          {without.length > 0 && <p className="mt-3">Not written in {without.map((l) => NAMES[l]).join(' or ')}. Those farmers read the {NAMES[noticeLanguage(ready.texts, without[0])]} words.</p>}
          <p className="mt-3">A sent message cannot be changed, only stopped.</p>
        </Confirm>
      )}
    </div>
  );
}
