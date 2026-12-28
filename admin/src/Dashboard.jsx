import { Link } from 'react-router';
import { mayDo } from '@hishob/shared';
import { useLoad } from './useLoad.js';
import { Actions } from './Activity.jsx';
import { POLICY_FIELDS, SETTING_NAMES } from './Settings.jsx';
import { Joined, Used } from './Chart.jsx';
import { day, farmers, Icon, NAMES, Problem } from './ui.jsx';

/** Splits a rectangle into plots whose areas match the values, largest first. */
function plots(rows, x = 0, y = 0, w = 100, h = 100) {
  if (!rows.length) return [];
  if (rows.length === 1) return [{ ...rows[0], x, y, w, h }];
  const total = rows.reduce((t, r) => t + r.farmers, 0);
  let first = 0;
  let cut = 0;
  while (cut < rows.length - 1 && (cut === 0 || first + rows[cut].farmers / 2 < total / 2)) first += rows[cut++].farmers;
  const share = first / total;
  // The map is about twice as wide as it is tall, so a wide plot is split across.
  return w * 2 >= h
    ? [...plots(rows.slice(0, cut), x, y, w * share, h), ...plots(rows.slice(cut), x + w * share, y, w * (1 - share), h)]
    : [...plots(rows.slice(0, cut), x, y, w, h * share), ...plots(rows.slice(cut), x, y + h * share, w, h * (1 - share))];
}
const FIELDS = [['#2f6630', 8], ['#4d7a2c', 82], ['#3b6b4a', 38], ['#5d6f24', 120], ['#2d6b55', 64]];

function Share({ title, rows, by, total }) {
  return (
    <section className="sheet">
      <h2 className="mb-3 text-2xl">{title}</h2>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r[by]}>
            <div className="flex justify-between"><span>{NAMES[r[by]] ?? r[by]}</span><b>{r.farmers}</b></div>
            <div className="mt-1 h-2 rounded-full bg-line"><div className="h-full rounded-full bg-pola" style={{ width: `${(r.farmers / total) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One number in the band at the top, with what it means and where it leads. */
function Figure({ name, value, to, children }) {
  const inside = (
    <>
      <span className="block font-semibold">{name}</span>
      <span className="block font-sign text-5xl leading-tight text-amount">{value.toLocaleString('en-IN')}</span>
      <span className="block leading-snug">{children}</span>
    </>
  );
  const box = 'block h-full min-w-0 p-4 sm:p-5';
  return <li className="min-w-0 border-white/25 even:border-l nth-[n+3]:border-t lg:not-first:border-l lg:nth-[n+3]:border-t-0">{to ? <Link to={to} className={`${box} hover:bg-night`}>{inside}</Link> : <div className={box}>{inside}</div>}</li>;
}

/** What an admin should look at, most urgent first. Only what this admin may do. */
function ToDo({ me, settings, waitingHelp, waitingSince, farmers: total, active, paused }) {
  const missing = POLICY_FIELDS.filter((key) => !settings[key]).map((key) => SETTING_NAMES[key].toLowerCase());
  const quiet = total - active;
  const list = [
    mayDo(me, 'HELP') && waitingHelp > 0 && ['/help', 'help', `Answer ${waitingHelp === 1 ? '1 question' : `${waitingHelp} questions`}`, `The oldest waits since ${day(waitingSince)}.`],
    mayDo(me, 'SETTINGS') && !settings.supportPhone && ['/settings', 'phone', 'Add a support phone', 'Farmers see no call button without it.'],
    mayDo(me, 'SETTINGS') && missing.length > 0 && ['/settings', 'settings', 'Finish the privacy policy', `Missing: ${missing.join(', ')}.`],
    mayDo(me, 'FARMERS', 'HELP') && quiet > 0 && ['/farmers?status=quiet', 'farmers', `${farmers(quiet)} not seen for 30 days`, 'They did not open the app in that time.'],
    mayDo(me, 'FARMERS', 'HELP') && paused > 0 && ['/farmers?status=paused', 'password', `${paused} paused ${paused === 1 ? 'account' : 'accounts'}`, 'They cannot sign in.'],
  ].filter(Boolean);
  return (
    <section className="sheet">
      <h2 className="text-2xl">Needs you</h2>
      {list.length ? (
        <ul className="mt-2">
          {list.map(([to, icon, title, text]) => (
            <li key={title} className="border-t border-line">
              <Link to={to} className="flex gap-3 py-3 hover:bg-page">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-sun"><Icon name={icon} size={20} /></span>
                <span className="min-w-0"><b className="block leading-tight text-pola underline underline-offset-4">{title}</b><span className="text-soft">{text}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 flex items-center gap-2 font-semibold text-paid"><Icon name="check" />Nothing is waiting for you.</p>}
    </section>
  );
}

function Newest({ rows }) {
  return (
    <section className="sheet">
      <h2 className="text-2xl">Newest farmers</h2>
      {rows.length ? (
        <ul className="mt-2">
          {rows.map((f) => (
            <li key={f.id} className="flex items-baseline justify-between gap-4 border-t border-line py-2.5">
              <span className="min-w-0 break-words"><Link to={`/farmers/${f.id}`} className="link">{f.name}</Link><span className="block text-soft">{f.village}, {f.district}</span></span>
              <span className="shrink-0 text-soft">{day(f.createdAt)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2">No farmer has joined yet.</p>}
      <Link to="/farmers" className="link mt-3 inline-block">See all farmers</Link>
    </section>
  );
}

/** `round` goes up every minute, so an open dashboard stays up to date. */
export function Dashboard({ me, round }) {
  const { data, error } = useLoad(`/overview?round=${round}`);
  if (!data) return error ? <Problem>{error}</Problem> : <p>Loading</p>;
  const shown = data.districts.slice(0, 11);
  const rest = data.districts.slice(11).reduce((t, d) => t + d.farmers, 0);
  const opensFarmers = mayDo(me, 'FARMERS', 'HELP');
  const answers = mayDo(me, 'HELP');
  const reports = mayDo(me, 'REPORTS') ? '/reports' : null;
  const map = plots(rest ? [...shown, { district: 'Other districts', state: '', farmers: rest }] : shown);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Dashboard</h1>
          <p className="mt-1 text-lg">{day(new Date())}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {mayDo(me, 'FARMERS') && <Link to="/farmers/new" className="btn"><Icon name="plus" />Add a farmer</Link>}
          {mayDo(me, 'MESSAGES') && <Link to="/messages/new" className="btn"><Icon name="messages" />Write a message</Link>}
        </div>
      </div>
      <Problem>{error}</Problem>
      <div>
        <ul className="grid grid-cols-2 bg-pola text-white lg:grid-cols-4">
          <Figure name="Farmers" value={data.farmers} to={opensFarmers && '/farmers'}>{data.joined} joined in the last 30 days</Figure>
          <Figure name="Used the app today" value={data.usedToday} to={reports}>{data.active} in the last 30 days</Figure>
          <Figure name="Bills in the last 7 days" value={data.billsThisWeek} to={reports}>{data.bills.toLocaleString('en-IN')} bills in all</Figure>
          {answers
            ? <Figure name="Questions waiting" value={data.waitingHelp} to="/help">{data.waitingSince ? `Oldest from ${day(data.waitingSince)}` : 'Every question is answered'}</Figure>
            : <Figure name="Messages showing" value={data.liveNotices} to={mayDo(me, 'MESSAGES') && '/messages'}>on the app’s home screen</Figure>}
        </ul>
        <div aria-hidden className="cloth-edge" />
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-3 xl:grid-rows-[auto_1fr]">
        <div className="min-w-0 xl:col-start-3"><ToDo me={me} {...data} /></div>
        <div className="min-w-0 space-y-6 xl:col-span-2 xl:col-start-1 xl:row-span-2 xl:row-start-1">
          {data.charts && <><Used rows={data.charts.used} /><Joined rows={data.charts.joined} /></>}
          <section>
            <h2 className="text-2xl">Where they farm</h2>
            <p className="mb-3 text-soft">Each field is a district. A bigger field has more farmers.</p>
            {map.length ? (
              <div className="overflow-x-auto"><div className="relative h-[26rem] min-w-[42rem] bg-soil">
                {map.map((p, i) => {
                  const [color, angle] = FIELDS[i % FIELDS.length];
                  const plot = (
                    <span
                      className="flex h-full w-full flex-col justify-end overflow-hidden p-3 text-white"
                      style={{ background: `repeating-linear-gradient(${angle}deg, #00000026 0 3px, transparent 3px 13px), linear-gradient(0deg, #00000059, transparent 60%), ${color}` }}
                    >
                      <b className="truncate text-lg leading-tight">{p.district}</b>
                      <span>{farmers(p.farmers)}</span>
                    </span>
                  );
                  return (
                    <div key={`${p.state}-${p.district}`} className="absolute p-[3px]" style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, height: `${p.h}%` }}>
                      {p.state && opensFarmers ? <Link to={`/farmers?district=${encodeURIComponent(p.district)}`} title={`${p.district}: ${p.farmers}`} className="block h-full hover:brightness-125">{plot}</Link> : plot}
                    </div>
                  );
                })}
              </div></div>
            ) : <p>No farmer has joined yet.</p>}
          </section>
          {mayDo(me) && (
            <section className="sheet">
              <h2 className="mb-3 text-2xl">What admins did last</h2>
              <Actions actions={data.actions} />
              <Link to="/activity" className="link mt-4 inline-block">See all activity</Link>
            </section>
          )}
        </div>
        <div className="min-w-0 space-y-6">
          {opensFarmers && <Newest rows={data.newest} />}
          <Share title="Main crop" rows={data.crops} by="crop" total={data.farmers} />
          <Share title="Language of the app" rows={data.languages} by="language" total={data.farmers} />
        </div>
      </div>
    </div>
  );
}
