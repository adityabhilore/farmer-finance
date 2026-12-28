import { lazy, StrictMode, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { mayDo } from '@hishob/shared';
import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router';
import { api, token } from './api.js';
import { useLoad } from './useLoad.js';
import { Dashboard } from './Dashboard.jsx';
import { Farmer, Farmers } from './Farmers.jsx';
import { AddFarmer } from './FarmerForm.jsx';
import { Help } from './Help.jsx';
import { Messages, NewMessage } from './Messages.jsx';
import { Records } from './Records.jsx';
import { Lists } from './Lists.jsx';
import { Reports } from './Reports.jsx';
import { MyPassword, Team } from './Team.jsx';
import { Settings } from './Settings.jsx';
import { Activity } from './Activity.jsx';
import { Field, Icon, Problem } from './ui.jsx';
import './index.css';

// Open to everyone, without signing in. Google Play links to both.
const PrivacyPage = lazy(() => import('./PublicPages.jsx').then((m) => ({ default: m.PrivacyPage })));
const DeleteAccountPage = lazy(() => import('./PublicPages.jsx').then((m) => ({ default: m.DeleteAccountPage })));

function SignIn({ onDone }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api('/login', { method: 'POST', body: Object.fromEntries(new FormData(event.target)) });
      token.set(data.token);
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <main className="grid min-h-dvh place-items-center bg-pola p-5">
      <form onSubmit={submit} className="w-full max-w-sm overflow-hidden rounded-lg bg-white">
        <div aria-hidden className="cloth-edge" />
        <div className="space-y-5 p-7 pt-5">
          <h1 className="text-3xl"><span lang="mr" className="block text-5xl leading-tight text-pola">हिशोब</span>Hishob admin</h1>
          <Field label="Mobile number"><input name="mobile" inputMode="tel" autoComplete="username" required className="field" /></Field>
          <Field label="Password"><input name="password" type="password" autoComplete="current-password" required className="field" /></Field>
          <Problem>{error}</Problem>
          <button className="btn btn-main w-full" disabled={busy}>Sign in</button>
        </div>
      </form>
    </main>
  );
}

// Where, name, icon, and who may open it. An empty list is only the main admin, no list is everyone.
const PAGES = [
  ['/', 'Dashboard', 'overview'],
  ['/farmers', 'Farmers', 'farmers', ['FARMERS', 'HELP']],
  ['/help', 'Help requests', 'help', ['HELP']],
  ['/messages', 'Messages', 'messages', ['MESSAGES']],
  ['/lists', 'Products, crops', 'lists', ['SETTINGS']],
  ['/reports', 'Reports', 'reports', ['REPORTS']],
  ['/settings', 'App settings', 'settings', ['SETTINGS']],
  ['/team', 'Admin team', 'team', []],
  ['/activity', 'Activity', 'activity', []],
];

function Menu({ me, waiting, onSignOut, onPick }) {
  const row = 'flex min-h-12 w-full items-center gap-3 rounded-lg px-4 text-left text-lg font-semibold';
  return (
    <div className="flex h-full">
      <div className="flex w-64 flex-col overflow-y-auto bg-pola p-3 text-white">
        <Link to="/" onClick={onPick} className="mb-5 px-4 pt-3 font-sign text-lg leading-tight"><span lang="mr" className="block text-4xl text-amount">हिशोब</span>Hishob admin</Link>
        <nav aria-label="Main" className="space-y-1">
          {PAGES.filter(([, , , rights]) => !rights || mayDo(me, ...rights)).map(([to, name, icon]) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={onPick} className={({ isActive }) => `${row} ${isActive ? 'bg-sun text-ink' : 'hover:bg-night'}`}><Icon name={icon} />{name}{to === '/help' && waiting > 0 && <span className="ml-auto min-w-7 rounded-full bg-gulal px-2 text-center text-base text-white">{waiting > 999 ? '999+' : waiting}<span className="sr-only"> waiting</span></span>}</NavLink>
          ))}
        </nav>
        <div className="mt-auto pt-6">
          <p className="px-4 pb-1 break-words">{me.name}</p>
          <NavLink to="/password" onClick={onPick} className={({ isActive }) => `${row} ${isActive ? 'bg-sun text-ink' : 'hover:bg-night'}`}><Icon name="password" />My password</NavLink>
          <button onClick={onSignOut} className={`${row} hover:bg-night`}><Icon name="out" />Sign out</button>
        </div>
      </div>
      <div aria-hidden className="cloth-side" />
    </div>
  );
}

function App() {
  const [signedIn, setSignedIn] = useState(Boolean(token.get()));
  if (!signedIn) return <SignIn onDone={() => setSignedIn(true)} />;
  return <SignedIn signOut={() => { token.set(null); setSignedIn(false); }} />;
}

/** Finds out who this is and what they may open. */
function SignedIn({ signOut }) {
  const { data, error, setData } = useLoad('/me');
  if (data && !data.me.mustChangePassword) return <Panel me={data.me} signOut={signOut} />;
  return (
    <main className="mx-auto max-w-md space-y-6 px-5 py-10">
      {data ? <MyPassword forced onDone={() => setData({ me: { ...data.me, mustChangePassword: false } })} /> : error ? <Problem>{error}</Problem> : <p>Loading</p>}
      {(data || error) && <button className="link" onClick={signOut}>Sign out</button>}
    </main>
  );
}

function Panel({ me, signOut }) {
  const drawer = useRef(null); // the menu on small screens
  // How many questions wait. Looked up again every minute, and when one is answered.
  const [round, setRound] = useState(0);
  const countAgain = () => setRound((n) => n + 1);
  const helps = mayDo(me, 'HELP');
  const waiting = useLoad(helps && `/help/waiting?round=${round}`).data?.waiting;
  useEffect(() => {
    const timer = setInterval(() => !document.hidden && countAgain(), 60_000);
    return () => clearInterval(timer);
  }, []);
  const only = (page, ...rights) => (mayDo(me, ...rights) ? page : <p className="text-xl">Your login does not open this page. Ask the main admin.</p>);
  const close = () => drawer.current.close();
  return (
    <div className="lg:flex">
      <div className="sticky top-0 hidden h-dvh shrink-0 lg:block"><Menu me={me} waiting={waiting} onSignOut={signOut} /></div>
      <header className="sticky top-0 z-10 lg:hidden">
        <div className="flex items-center gap-3 bg-pola px-3 py-2 text-white">
          <button onClick={() => drawer.current.showModal()} aria-label="Open menu" className="grid size-11 place-items-center rounded-lg hover:bg-night"><Icon name="menu" size={26} /></button>
          <Link to="/" className="font-sign text-xl"><span lang="mr" className="text-amount">हिशोब</span> admin</Link>
        </div>
        <div aria-hidden className="cloth-edge" />
      </header>
      <dialog ref={drawer} aria-label="Menu" onClick={(e) => e.target === drawer.current && close()} className="m-0 h-dvh max-h-none bg-transparent backdrop:bg-ink/60">
        <Menu me={me} waiting={waiting} onSignOut={signOut} onPick={close} />
        <button onClick={close} aria-label="Close menu" className="absolute top-3 right-4 grid size-11 place-items-center rounded-lg text-white hover:bg-night"><Icon name="close" size={26} /></button>
      </dialog>
      <main className="mx-auto w-full max-w-6xl min-w-0 px-5 py-8 lg:px-10">
        <Routes>
          <Route path="/" element={<Dashboard me={me} round={round} />} />
          <Route path="/farmers" element={only(<Farmers me={me} />, 'FARMERS', 'HELP')} />
          <Route path="/farmers/new" element={only(<AddFarmer />, 'FARMERS')} />
          <Route path="/farmers/:id" element={only(<Farmer me={me} />, 'FARMERS', 'HELP')} />
          <Route path="/farmers/:id/records" element={only(<Records />, 'HELP')} />
          <Route path="/help" element={only(<Help onChange={countAgain} />, 'HELP')} />
          <Route path="/messages" element={only(<Messages />, 'MESSAGES')} />
          <Route path="/messages/new" element={only(<NewMessage />, 'MESSAGES')} />
          <Route path="/lists" element={only(<Lists />, 'SETTINGS')} />
          <Route path="/reports" element={only(<Reports me={me} />, 'REPORTS')} />
          <Route path="/settings" element={only(<Settings />, 'SETTINGS')} />
          <Route path="/team" element={only(<Team me={me} />)} />
          <Route path="/activity" element={only(<Activity />)} />
          <Route path="/password" element={<MyPassword />} />
          <Route path="*" element={<p className="text-xl">This page does not exist. <Link to="/" className="link">Go to the dashboard</Link></p>} />
        </Routes>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/delete-account" element={<DeleteAccountPage />} />
          <Route path="*" element={<App />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
);
