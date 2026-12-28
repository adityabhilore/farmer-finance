import { useState } from 'react';
import { Link } from 'react-router';
import { noticeLanguage } from '@hishob/shared';
import { useLoad } from './useLoad.js';
import { SETTING_NAMES } from './Settings.jsx';
import { day, Pager, Problem, time } from './ui.jsx';

const Farmer = ({ of }) => (of ? <Link to={`/farmers/${of.id}`} className="link">{of.name}</Link> : 'a farmer whose account is now deleted');
const title = (notice) => notice && notice.texts[noticeLanguage(notice.texts, 'mr')].title;
const WORDS = {
  SIGNED_IN: () => 'signed in',
  ACCOUNT_PAUSED: (a) => <>paused the account of <Farmer of={a.farmer} /></>,
  ACCOUNT_RESUMED: (a) => <>turned on the account of <Farmer of={a.farmer} /></>,
  PASSWORD_RESET: (a) => <>reset the password of <Farmer of={a.farmer} /></>,
  MESSAGE_SENT: (a) => <>sent the message <b>{title(a.notice)}</b></>,
  MESSAGE_STOPPED: (a) => <>stopped the message <b>{title(a.notice)}</b></>,
  SETTINGS_CHANGED: () => 'changed the app settings',
};

/** What admins did, newest first, under the day it happened. */
export function Actions({ actions }) {
  const days = Object.entries(Object.groupBy(actions, (a) => day(a.createdAt)));
  return days.map(([date, rows]) => (
    <section key={date} className="mb-6 last:mb-0">
      <h3 className="mb-1 font-semibold text-soft">{date}</h3>
      <ul>
        {rows.map((a) => (
          <li key={a.id} className="flex gap-4 border-t border-line py-3">
            <time dateTime={a.createdAt} className="w-20 shrink-0 text-soft tabular-nums">{time(a.createdAt)}</time>
            <div className="min-w-0 break-words">
              {a.admin?.name ?? 'An admin'} {WORDS[a.action]?.(a) ?? a.action}
              {a.action === 'SETTINGS_CHANGED' && (
                <ul className="mt-1 text-soft">
                  {a.details.map((c) => <li key={c.key}>{SETTING_NAMES[c.key]}: was {c.from || 'empty'}, now {c.to || 'empty'}</li>)}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  ));
}

export function Activity() {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad(`/log?page=${page}`);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl">Activity</h1>
        <p className="mt-2 max-w-2xl text-lg">Everything admins did here. This list cannot be changed or deleted here.</p>
      </div>
      <Problem>{error}</Problem>
      {data && (data.actions.length ? <div className="sheet max-w-3xl"><Actions actions={data.actions} /></div> : <p className="text-lg">Nothing has been done yet.</p>)}
      {data && <Pager {...data} onPage={setPage} />}
    </div>
  );
}
