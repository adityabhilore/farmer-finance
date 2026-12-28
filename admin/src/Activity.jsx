import { useState } from 'react';
import { Link } from 'react-router';
import { noticeLanguage } from '@hishob/shared';
import { useLoad } from './useLoad.js';
import { SETTING_NAMES } from './Settings.jsx';
import { rightNames } from './Team.jsx';
import { day, Pager, Problem, time } from './ui.jsx';

const Farmer = ({ of }) => (of ? <Link to={`/farmers/${of.id}`} className="link">{of.name}</Link> : 'a farmer whose account is now deleted');
const Name = ({ of: { details } }) => <>the {details.kind === 'CROP' ? 'crop' : 'product'} <b>{details.name}</b></>;
const title = (notice) => notice && notice.texts[noticeLanguage(notice.texts, 'mr')].title;
const DETAIL_NAMES = { name: 'name', mobile: 'mobile number', village: 'village', taluka: 'taluka', district: 'district', state: 'state', crop: 'main crop', language: 'language' };
const WORDS = {
  SIGNED_IN: () => 'signed in',
  ACCOUNT_PAUSED: (a) => <>paused the account of <Farmer of={a.farmer} /></>,
  ACCOUNT_RESUMED: (a) => <>turned on the account of <Farmer of={a.farmer} /></>,
  ACCOUNT_ADDED: (a) => <>added <Farmer of={a.farmer} /></>,
  ACCOUNT_DELETED: () => 'deleted the account of a farmer who asked for it',
  DETAILS_CHANGED: (a) => <>corrected the {a.details.map((key) => DETAIL_NAMES[key]).join(', ')} of <Farmer of={a.farmer} /></>,
  RECORDS_SEEN: (a) => <>looked at the records of <Farmer of={a.farmer} />, who allowed it</>,
  HELP_DONE: (a) => <>finished a help request from <Farmer of={a.farmer} /></>,
  PASSWORD_RESET: (a) => <>reset the password of <Farmer of={a.farmer} /></>,
  MESSAGE_SENT: (a) => <>sent the message <b>{title(a.notice)}</b></>,
  MESSAGE_STOPPED: (a) => <>stopped the message <b>{title(a.notice)}</b></>,
  SETTINGS_CHANGED: () => 'changed the app settings',
  LIST_ADDED: (a) => <>added <Name of={a} /></>,
  LIST_CHANGED: (a) => <>changed the names of <Name of={a} /></>,
  LIST_HIDDEN: (a) => <>hid <Name of={a} /></>,
  LIST_SHOWN: (a) => <>showed <Name of={a} /> again</>,
  ADMIN_ADDED: (a) => <>added the admin <b>{a.details.name}</b>, who can use: {rightNames(a.details.rights)}</>,
  ADMIN_CHANGED: (a) => <>changed the admin <b>{a.details.name}</b>, who can now use: {rightNames(a.details.rights)}</>,
  ADMIN_PAUSED: (a) => <>paused the admin <b>{a.details.name}</b></>,
  ADMIN_RESUMED: (a) => <>turned on the admin <b>{a.details.name}</b></>,
  ADMIN_PASSWORD_RESET: (a) => <>reset the password of the admin <b>{a.details.name}</b></>,
  DOWNLOADED: (a) => `downloaded the list of ${a.details.list === 'help' ? 'help requests' : 'farmers'}`,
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
