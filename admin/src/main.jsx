import { lazy, StrictMode, Suspense, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router';
import { api, token } from './api.js';
import { Overview } from './Overview.jsx';
import { Farmer, Farmers } from './Farmers.jsx';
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
    <main className="grid min-h-dvh place-items-center bg-soil p-5">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-lg bg-leaf p-7">
        <h1 className="text-4xl">Hishob admin</h1>
        <label className="block font-semibold">Mobile number<input name="mobile" inputMode="tel" autoComplete="username" required className="field mt-1 font-normal" /></label>
        <label className="block font-semibold">Password<input name="password" type="password" autoComplete="current-password" required className="field mt-1 font-normal" /></label>
        {error && <p role="alert" className="font-semibold text-due">{error}</p>}
        <button className="btn btn-main w-full" disabled={busy}>Sign in</button>
      </form>
    </main>
  );
}

function App() {
  const [signedIn, setSignedIn] = useState(Boolean(token.get()));
  if (!signedIn) return <SignIn onDone={() => setSignedIn(true)} />;
  const tab = ({ isActive }) => `border-b-4 px-1 py-4 font-semibold ${isActive ? 'border-[#bbd35c] text-white' : 'border-transparent text-[#e3d3c6] hover:text-white'}`;
  return (
    <>
      <header className="bg-soil text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-7 px-5">
          <Link to="/" className="mr-auto py-3 font-sign text-2xl">Hishob admin</Link>
          <NavLink to="/" end className={tab}>Overview</NavLink>
          <NavLink to="/farmers" className={tab}>Farmers</NavLink>
          <button onClick={() => { token.set(null); setSignedIn(false); }} className="py-4 font-semibold text-[#e3d3c6] hover:text-white">Sign out</button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-9">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/farmers" element={<Farmers />} />
          <Route path="/farmers/:id" element={<Farmer />} />
          <Route path="*" element={<p className="text-xl">This page does not exist. <Link to="/" className="text-vine underline">Go to the overview</Link></p>} />
        </Routes>
      </main>
    </>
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
