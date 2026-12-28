import { lazy, StrictMode, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router';
import { api, token } from './api.js';
import { useLoad } from './useLoad.js';
import { Overview } from './Overview.jsx';
import { Farmer, Farmers } from './Farmers.jsx';
import { AddFarmer } from './FarmerForm.jsx';
import { Help } from './Help.jsx';
import { Messages, NewMessage } from './Messages.jsx';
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

const PAGES = [['/', 'Overview', 'overview'], ['/farmers', 'Farmers', 'farmers'], ['/help', 'Help requests', 'help'], ['/messages', 'Messages', 'messages'], ['/settings', 'App settings', 'settings'], ['/activity', 'Activity', 'activity']];

function Menu({ waiting, onSignOut, onPick }) {
  const row = 'flex min-h-12 w-full items-center gap-3 rounded-lg px-4 text-left text-lg font-semibold';
  return (
    <div className="flex h-full">
      <div className="flex w-60 flex-col bg-pola p-3 text-white">
        <Link to="/" onClick={onPick} className="mb-5 px-4 pt-3 font-sign text-lg leading-tight"><span lang="mr" className="block text-4xl text-amount">हिशोब</span>Hishob admin</Link>
        <nav aria-label="Main" className="space-y-1">
          {PAGES.map(([to, name, icon]) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={onPick} className={({ isActive }) => `${row} ${isActive ? 'bg-sun text-ink' : 'hover:bg-night'}`}><Icon name={icon} />{name}{to === '/help' && waiting > 0 && <span className="ml-auto min-w-7 rounded-full bg-gulal px-2 text-center text-base text-white">{waiting}<span className="sr-only"> waiting</span></span>}</NavLink>
          ))}
        </nav>
        <button onClick={onSignOut} className={`${row} mt-auto hover:bg-night`}><Icon name="out" />Sign out</button>
      </div>
      <div aria-hidden className="cloth-side" />
    </div>
  );
}

function App() {
  const [signedIn, setSignedIn] = useState(Boolean(token.get()));
  if (!signedIn) return <SignIn onDone={() => setSignedIn(true)} />;
  return <Panel signOut={() => { token.set(null); setSignedIn(false); }} />;
}

function Panel({ signOut }) {
  const drawer = useRef(null); // the menu on small screens
  // How many questions wait. Looked up again every minute, and when one is answered.
  const [round, setRound] = useState(0);
  const countAgain = () => setRound((n) => n + 1);
  const waiting = useLoad(`/help/waiting?round=${round}`).data?.waiting;
  useEffect(() => {
    const timer = setInterval(() => !document.hidden && countAgain(), 60_000);
    return () => clearInterval(timer);
  }, []);
  const close = () => drawer.current.close();
  return (
    <div className="lg:flex">
      <div className="sticky top-0 hidden h-dvh shrink-0 lg:block"><Menu waiting={waiting} onSignOut={signOut} /></div>
      <header className="sticky top-0 z-10 lg:hidden">
        <div className="flex items-center gap-3 bg-pola px-3 py-2 text-white">
          <button onClick={() => drawer.current.showModal()} aria-label="Open menu" className="grid size-11 place-items-center rounded-lg hover:bg-night"><Icon name="menu" size={26} /></button>
          <Link to="/" className="font-sign text-xl"><span lang="mr" className="text-amount">हिशोब</span> admin</Link>
        </div>
        <div aria-hidden className="cloth-edge" />
      </header>
      <dialog ref={drawer} aria-label="Menu" onClick={(e) => e.target === drawer.current && close()} className="m-0 h-dvh max-h-none bg-transparent backdrop:bg-ink/60">
        <Menu waiting={waiting} onSignOut={signOut} onPick={close} />
        <button onClick={close} aria-label="Close menu" className="absolute top-3 right-4 grid size-11 place-items-center rounded-lg text-white hover:bg-night"><Icon name="close" size={26} /></button>
      </dialog>
      <main className="mx-auto w-full max-w-6xl min-w-0 px-5 py-8 lg:px-10">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/farmers" element={<Farmers />} />
          <Route path="/farmers/new" element={<AddFarmer />} />
          <Route path="/help" element={<Help onChange={countAgain} />} />
          <Route path="/farmers/:id" element={<Farmer />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/messages/new" element={<NewMessage />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/activity" element={<Activity />} />
          <Route path="*" element={<p className="text-xl">This page does not exist. <Link to="/" className="link">Go to the overview</Link></p>} />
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
