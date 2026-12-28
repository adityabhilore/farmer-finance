// Pages for farmers that anyone can open: the privacy policy, and deleting an account without the app.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { check, dashboard, formatRupees, loginSchema, privacyPolicy, sharedText } from '@hishob/shared';
import { SERVER } from './api.js';

const LANGUAGES = [['mr', 'मराठी'], ['hi', 'हिन्दी'], ['en', 'English']];

// [English, मराठी, हिन्दी], for this website only.
const TEXT = {
  intro: ['You can delete your Hishob account here, even if the app is not on your phone.', 'ॲप फोनवर नसले तरी तुम्ही तुमचे हिशोब खाते इथे मिटवू शकता.', 'ऐप फोन पर न हो तो भी आप अपना हिशोब खाता यहां मिटा सकते हैं.'],
  signIn: ['First, sign in to your account. Nothing is deleted yet.', 'आधी तुमच्या खात्यात लॉग इन करा. अजून काहीही मिटवले जाणार नाही.', 'पहले अपने खाते में लॉग इन करें. अभी कुछ भी नहीं मिटेगा.'],
  next: ['Next', 'पुढे', 'आगे'],
  forgot: ['Forgot your password? Ask Hishob support for a new one.', 'पासवर्ड विसरलात? हिशोब सपोर्टकडून नवीन घ्या.', 'पासवर्ड भूल गए? हिशोब सपोर्ट से नया लें.'],
  account: ['Account: {name}, {mobile}', 'खाते: {name}, {mobile}', 'खाता: {name}, {mobile}'],
  records: ['All your shops, farms and bills', 'तुमची सर्व दुकाने, शेते आणि बिले', 'आपकी सभी दुकानें, खेत और बिल'],
  kept: ['Your account is not deleted.', 'तुमचे खाते मिटवलेले नाही.', 'आपका खाता नहीं मिटाया गया है.'],
  phones: ['If Hishob is still on a phone, sign out there too. That removes the copy on the phone.', 'एखाद्या फोनवर हिशोब ॲप असेल, तर तिथेही लॉग आउट करा. त्यामुळे फोनवरील प्रत मिटेल.', 'अगर किसी फोन पर हिशोब ऐप है, तो वहां भी लॉग आउट करें. इससे फोन की कॉपी मिट जाएगी.'],
};

async function call(method, path, { token, body } = {}) {
  let res;
  try {
    res = await fetch(`${SERVER}/api${path}`, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new Error('OFFLINE'), { status: 0, code: 'OFFLINE' });
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw Object.assign(new Error('refused'), { status: res.status, code: data?.error?.code ?? 'SERVER_ERROR' });
  return data;
}

function useLanguage(title) {
  const [params, setParams] = useSearchParams();
  const asked = params.get('lang');
  const language = LANGUAGES.some(([code]) => code === asked) ? asked : 'mr';
  const t = (key, values) => (TEXT[key]
    ? TEXT[key][{ en: 0, mr: 1, hi: 2 }[language]].replace(/\{(\w+)\}/g, (_, name) => values?.[name] ?? '')
    : sharedText(language, key, values));
  const heading = t(title);
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = `${heading} | Hishob हिशोब`;
  }, [language, heading]);
  return { language, t, setLanguage: (code) => setParams({ lang: code }, { replace: true }) };
}

/** What the admin filled in: { info }, or { failed } without internet. Empty while it is on its way. */
function useInfo() {
  const [state, setState] = useState({});
  useEffect(() => {
    call('GET', '/app-info').then(setState, () => setState({ failed: true }));
  }, []);
  return state;
}

function Frame({ language, setLanguage, t, title, children }) {
  return (
    <div className="min-h-dvh bg-page">
      <header className="bg-pola text-white">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <span className="font-sign text-4xl text-amount" lang="mr">हिशोब</span>
          <div className="flex gap-1">
            {LANGUAGES.map(([code, name]) => (
              <button key={code} lang={code} aria-pressed={code === language} onClick={() => setLanguage(code)} className={`min-h-11 rounded-lg px-3 font-semibold ${code === language ? 'bg-white text-pola' : 'text-white hover:bg-white/15'}`}>{name}</button>
            ))}
          </div>
        </div>
      </header>
      <div aria-hidden className="cloth-edge" />
      <main className="mx-auto max-w-2xl px-5 py-8 text-lg leading-relaxed">
        <h1 className="mb-5 text-4xl leading-tight">{title}</h1>
        {children}
      </main>
      <footer className="mx-auto flex max-w-2xl flex-wrap gap-x-6 gap-y-2 px-5 pb-10 font-semibold text-pola underline underline-offset-4">
        <Link to={`/privacy?lang=${language}`}>{t('privacyPolicy')}</Link>
        <Link to={`/delete-account?lang=${language}`}>{t('deleteAccount')}</Link>
      </footer>
    </div>
  );
}

export function PrivacyPage() {
  const page = useLanguage('privacyPolicy');
  const { info, failed } = useInfo();
  const { title, draft, intro, sections } = privacyPolicy(page.language, info);
  if (!info && !failed) return <Frame {...page} title={title} />;
  const note = failed ? page.t('OFFLINE') : draft;
  return (
    <Frame {...page} title={title}>
      {note && <p className="mb-4 font-semibold text-due">{note}</p>}
      <p>{intro}</p>
      {sections.map((section) => (
        <section key={section.title} className="mt-8">
          <h2 className="mb-2 text-2xl">{section.title}</h2>
          {section.points.map((point) => <p key={point} className="mt-2">{point}</p>)}
        </section>
      ))}
    </Frame>
  );
}

const MAIN = 'min-h-13 w-full rounded-xl bg-sun px-5 font-semibold disabled:opacity-60';

export function DeleteAccountPage() {
  const page = useLanguage('deleteAccount');
  const { t } = page;
  const { info } = useInfo();
  const [form, setForm] = useState({ mobile: '', password: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [account, setAccount] = useState(null); // signed in, for this page only and never stored
  const [result, setResult] = useState(null); // 'deleted' or 'kept'
  const noAnswer = useRef(false);

  async function run(work) {
    setBusy(true);
    setErrors({});
    try {
      await work();
    } catch (e) {
      setErrors({ form: e.code === 'WRONG_PASSWORD' ? 'wrongPassword' : e.code ?? 'SERVER_ERROR' });
    }
    setBusy(false);
  }
  function signIn(event) {
    event.preventDefault();
    setResult(null);
    const { data, errors: wrong } = check(loginSchema, form);
    if (wrong) return setErrors(wrong);
    return run(async () => {
      const { token, user } = await call('POST', '/auth/login', { body: data });
      // With a temporary password from support, records stay closed until a new one is chosen. Deleting still works.
      const records = user.mustChangePassword ? null : await call('GET', '/snapshot', { token });
      setAccount({ token, user, records });
    });
  }
  const remove = () => run(async () => {
    try {
      await call('POST', '/auth/delete-account', { token: account.token, body: { password: form.password } });
    } catch (e) {
      // The first try can succeed although its answer got lost. The account is then unknown at the second try.
      if (!(noAnswer.current && e.status === 401)) {
        noAnswer.current = e.status === 0;
        throw e;
      }
    }
    finish('deleted');
  });
  function finish(how) {
    setAccount(null);
    setForm({ mobile: '', password: '' });
    setErrors({});
    setResult(how);
  }

  const field = (key, extra) => (
    <label className="block font-semibold">
      {t(key)}
      <input
        value={form[key]} onChange={(e) => { setForm({ ...form, [key]: e.target.value }); setErrors({}); }}
        aria-invalid={Boolean(errors[key])} className="mt-1 block min-h-13 w-full rounded-xl border-2 border-[#bfcae3] bg-white px-4 font-normal" {...extra}
      />
      {errors[key] && <span role="alert" className="text-base text-due">{t(errors[key])}</span>}
    </label>
  );
  const problem = errors.form && <p role="alert" className="font-semibold text-due">{t(errors.form)}</p>;

  if (result === 'deleted') {
    return (
      <Frame {...page} title={t('deleteAccount')}>
        <div role="status" className="space-y-3 border-l-6 border-paid bg-white p-5">
          <p className="text-xl font-semibold">{t('accountDeleted')}</p>
          <p>{t('phones')}</p>
        </div>
      </Frame>
    );
  }
  if (account) {
    const { records, user } = account;
    const count = (key, n) => t(n === 1 ? `${key}One` : key, { n });
    const lost = records
      ? [['billCount', records.purchases], ['shopCount', records.shops], ['farmCount', records.farms]].filter(([, rows]) => rows.length).map(([key, rows]) => count(key, rows.length))
      : [t('records')];
    const due = records ? dashboard(records.shops, records.purchases, records.payments).remainingPaise : 0;
    return (
      <Frame {...page} title={t('deleteAccount')}>
        <div className="space-y-5">
          <p className="font-semibold">{t('account', user)}</p>
          <div className="space-y-2 border-l-6 border-due bg-white p-5">
            <h2 className="font-sans text-xl font-extrabold text-due">{t('deleteWhat')}</h2>
            <ul className="list-disc space-y-1 pl-6">
              {[...lost, t('deleteAlso'), t('deleteLogin')].map((line) => <li key={line}>{line}</li>)}
            </ul>
            <p className="font-semibold">{t('deleteNoReturn')}</p>
          </div>
          {due > 0 && <p>{t('deleteDue', { amount: formatRupees(due) })}</p>}
          {problem}
          <button disabled={busy} onClick={remove} className="min-h-13 w-full rounded-xl border-2 border-due bg-white px-5 font-semibold text-due hover:bg-due hover:text-white disabled:opacity-60">{t('deleteNow')}</button>
          <button disabled={busy} onClick={() => finish('kept')} className={MAIN}>{t('keepAccount')}</button>
        </div>
      </Frame>
    );
  }
  return (
    <Frame {...page} title={t('deleteAccount')}>
      {result === 'kept' && <p role="status" className="mb-5 border-l-6 border-paid bg-white p-4 font-semibold">{t('kept')}</p>}
      <p>{t('intro')}</p>
      <form noValidate onSubmit={signIn} className="mt-6 space-y-5">
        <p>{t('signIn')}</p>
        {field('mobile', { inputMode: 'tel', autoComplete: 'username' })}
        {field('password', { type: 'password', autoComplete: 'current-password' })}
        {problem}
        <button disabled={busy} className={MAIN}>{t('next')}</button>
        <p className="text-base">{t('forgot')} {info?.supportPhone || info?.contact}</p>
      </form>
    </Frame>
  );
}
