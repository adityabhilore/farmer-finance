import { useState } from 'react';
import { Link } from 'react-router';
import { api } from './api.js';
import { useLoad } from './useLoad.js';
import { Confirm, day, Icon, letsUsLook, NAMES, Pager, Problem, time } from './ui.jsx';

const TOPICS = { BILL: 'A bill', PAYMENT: 'A payment', DETAILS: 'Name or mobile number', APP: 'The app does not work well', OTHER: 'Something else' };

/** One question from a farmer, with its answer when there is one. */
export function Question({ of: h, children }) {
  return (
    <li className={`border-l-8 bg-white p-5 ${h.doneAt ? 'border-line' : 'border-sun'}`}>
      <p className="text-soft">{day(h.createdAt)}, {time(h.createdAt)}</p>
      <h2 className="font-sans text-xl font-extrabold">{TOPICS[h.topic]}</h2>
      <p className={`break-words whitespace-pre-line ${h.text ? '' : 'text-soft'}`}>{h.text ?? 'They wrote nothing more.'}</p>
      {h.doneAt && <p className="mt-2 break-words whitespace-pre-line"><b className="text-paid">Done on {day(h.doneAt)}.</b> {h.answer ?? 'No written answer.'}</p>}
      {children}
    </li>
  );
}

function Answer({ to: h, onDone, onClose }) {
  const [answer, setAnswer] = useState('');
  return (
    <Confirm title="Mark as done" action="Mark as done" onClose={onClose} run={async () => { await api(`/help/${h.id}/done`, { method: 'POST', body: { answer } }); onDone(); }}>
      <label className="block">
        <span className="font-semibold">Answer to {h.farmer.name}</span>
        <span className="block text-soft">They read {NAMES[h.farmer.language]}. It shows on their home screen. Leave it empty if you already helped them by phone.</span>
        <textarea name="answer" rows={4} maxLength={500} value={answer} onChange={(e) => setAnswer(e.target.value)} lang={h.farmer.language} className="field mt-1 py-2" />
      </label>
    </Confirm>
  );
}

export function Help({ onChange }) {
  const [status, setStatus] = useState('waiting');
  const [page, setPage] = useState(1);
  const [round, setRound] = useState(0);
  const [answering, setAnswering] = useState(null);
  const { data, error } = useLoad(`/help?status=${status}&page=${page}&round=${round}`);
  const show = (next) => { setStatus(next); setPage(1); };
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl">Help requests</h1>
        <p className="mt-2 max-w-2xl text-lg">Questions farmers send from the app. Call them, or write an answer that they read in the app.</p>
      </div>
      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        {[['waiting', 'Waiting'], ['done', 'Done']].map(([key, name]) => (
          <button key={key} aria-pressed={status === key} onClick={() => show(key)} className={`min-h-11 rounded-lg px-4 font-semibold ${status === key ? 'bg-pola text-white' : 'bg-white text-pola hover:bg-line'}`}>{name}</button>
        ))}
      </div>
      <Problem>{error}</Problem>
      {data && !data.help.length && <p className="text-lg">{status === 'done' ? 'Nothing is done yet.' : 'No farmer is waiting for help.'}</p>}
      {data?.help.length > 0 && (
        <ul className="max-w-3xl space-y-4">
          {data.help.map((h) => (
            <Question key={h.id} of={h}>
              <p className="mt-3">
                <Link to={`/farmers/${h.farmer.id}`} className="link">{h.farmer.name}</Link>, {h.farmer.village}, {h.farmer.district}. Reads {NAMES[h.farmer.language]}.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <a href={`tel:${h.farmer.mobile}`} className="btn"><Icon name="phone" />Call {h.farmer.mobile}</a>
                {letsUsLook(h.farmer) && <Link to={`/farmers/${h.farmer.id}/records`} className="btn">See records</Link>}
                {!h.doneAt && <button className="btn btn-main" onClick={() => setAnswering(h)}>Answer or mark as done</button>}
              </div>
            </Question>
          ))}
        </ul>
      )}
      {data && <Pager {...data} onPage={setPage} />}
      {answering && <Answer key={answering.id} to={answering} onClose={() => setAnswering(null)} onDone={() => { setRound(round + 1); setPage(1); onChange(); }} />}
    </div>
  );
}
