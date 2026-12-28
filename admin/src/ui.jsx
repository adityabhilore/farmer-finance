// Small pieces that every admin page uses.
import { useEffect, useRef, useState } from 'react';

const ICONS = {
  overview: 'M4 11.500 12 4l8 7.500M6 10v10h12V10M10 20v-5.500h4V20',
  farmers: 'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.500 2.700-5.500 6.500-5.500s6.500 2 6.500 5.500M16 5a3.200 3.200 0 0 1 0 6.200M18 14.800c2.200.700 3.500 2.500 3.500 5.200',
  messages: 'M4 10v4h3l9 4.500v-13L7 10zM8.500 14.800l1.300 4.700h2.700l-1.300-3.300M19 9.500c1 1.500 1 3.500 0 5',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  help: 'M12 20.500a8.500 8.500 0 1 0-7.400-4.300L3.500 20.500l4.300-1.100A8.500 8.500 0 0 0 12 20.500zM9.800 9.700a2.300 2.300 0 1 1 3.300 2.100c-.700.400-1.100.900-1.100 1.700M12 16.300h.010',
  activity: 'M12 20.500a8.500 8.500 0 1 0-8.200-6.300M12 7v5l3.500 2M3.500 9.500v4.800h4.800',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  out: 'M14 5H5v14h9M10 12h10M16.500 8.500 20 12l-3.500 3.500',
  phone: 'M6 4h3.500l1.500 4.500-2 1.500c1 2.200 2.800 4 5 5l1.500-2 4.500 1.500V18c0 1.200-.8 2-2 2C10.500 20 4 13.500 4 6c0-1.200.8-2 2-2z',
  check: 'M5 12.500 10 17.500 19.500 7',
  plus: 'M12 5v14M5 12h14',
  lists: 'M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.010M4.500 12h.010M4.500 17.500h.010',
  reports: 'M4 20h16M7 16.500v-5M12 16.500V5M17 16.500V9',
  team: 'M12 3.500 5 6v5.500c0 4.300 2.800 7.300 7 9 4.200-1.700 7-4.700 7-9V6zM9 12l2.200 2.200L15.200 10',
  password: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3M12 14.500v2',
  download: 'M12 4v11M7.500 11 12 15.500 16.500 11M5 20h14',
};
export const Icon = ({ name, size = 22 }) => (
  <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={ICONS[name]} /></svg>
);

const IST = { timeZone: 'Asia/Kolkata' };
export const day = (value) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...IST });
export const time = (value) => new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', ...IST });
/** Whether a farmer lets support look at their records now. */
export const letsUsLook = (farmer) => Date.parse(farmer.supportUntil) > Date.now();
export const farmers = (n) => `${n} ${n === 1 ? 'farmer' : 'farmers'}`;
export const NAMES = { grape: 'Grapes', onion: 'Onion', pomegranate: 'Pomegranate', sugarcane: 'Sugarcane', mr: 'Marathi', hi: 'Hindi', en: 'English' };

export const Problem = ({ children }) => (children ? <p role="alert" className="font-semibold text-due">{children}</p> : null);

const WRONG = {
  required: 'Fill this in.',
  tooLong: 'This is too long.',
  badMobile: 'Write a 10-digit mobile number.',
  mobileTaken: 'Another account already uses this number.',
  badPhone: 'Write a phone number, for example 98765 43210.',
  badDate: 'Choose a date.',
  pastDate: 'Choose today or a later day.',
  badDays: 'Write a number of days, for example 30.',
  nameTaken: 'This name is already in the list.',
  shortPassword: 'Use at least 8 letters or numbers.',
  wrongPassword: 'This is not your current password.',
  needText: 'Write the message in at least one language.',
};
export const wrong = (key) => key && (WRONG[key] ?? 'Check this.');

/** A label with one control, a hint and the error for it. */
export function Field({ label, hint, error, children }) {
  return (
    <label className="block">
      <span className="font-semibold">{label}</span>
      {hint && <span className="block text-soft">{hint}</span>}
      <span className="mt-1 block">{children}</span>
      {error && <span role="alert" className="mt-1 block font-semibold text-due">{wrong(error)}</span>}
    </label>
  );
}

export function Pager({ page, pages, onPage }) {
  if (!(pages > 1)) return null;
  return (
    <nav aria-label="Pages" className="flex items-center gap-4">
      <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

/** Asks before something happens. `action` is the word on the button, `run` does the work and may throw. */
export function Confirm({ title, action, danger, run, onClose, children }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);
  async function confirm() {
    setBusy(true);
    setProblem('');
    try {
      await run();
      dialog.current?.close(); // gone already when the work opened another page
    } catch (e) {
      setProblem(e.message);
      setBusy(false);
    }
  }
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="ask" className="m-auto w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-lg text-ink backdrop:bg-ink/60">
      <div aria-hidden className="cloth-edge" />
      <div className="space-y-5 p-7 pt-5">
        <h2 id="ask" className="text-2xl">{title}</h2>
        <div onChange={() => setProblem('')}>{children}</div>
        <Problem>{problem}</Problem>
        <div className="flex flex-wrap gap-3">
          <button className={`btn ${danger ? 'btn-due' : 'btn-main'}`} disabled={busy} onClick={confirm}>{action}</button>
          <button className="btn btn-plain" onClick={() => dialog.current.close()}>Go back</button>
        </div>
      </div>
    </dialog>
  );
}
