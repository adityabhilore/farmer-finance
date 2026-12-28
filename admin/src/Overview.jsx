import { Link } from 'react-router';
import { mayDo } from '@hishob/shared';
import { useLoad } from './useLoad.js';
import { Actions } from './Activity.jsx';
import { POLICY_FIELDS, SETTING_NAMES } from './Settings.jsx';
import { farmers, NAMES, Problem } from './ui.jsx';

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
    <section>
      <h2 className="mb-3 text-2xl">{title}</h2>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r[by]}>
            <div className="flex justify-between"><span>{NAMES[r[by]] ?? r[by]}</span><b>{r.farmers}</b></div>
            <div className="mt-1 h-2 rounded-full bg-pola" style={{ width: `${(r.farmers / total) * 100}%` }} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What is waiting for an admin. */
function ToDo({ me, settings, ...data }) {
  const waitingHelp = mayDo(me, 'HELP') ? data.waitingHelp : 0;
  const missing = POLICY_FIELDS.filter((key) => !settings[key]).map((key) => SETTING_NAMES[key].toLowerCase());
  const work = mayDo(me, 'SETTINGS') ? [
    !settings.supportPhone && 'Farmers see no call button, because there is no support phone number.',
    missing.length > 0 && `The privacy policy is still a draft. Missing: ${missing.join(', ')}.`,
  ].filter(Boolean) : [];
  if (!work.length && !waitingHelp) return null;
  return (
    <section className="max-w-3xl border-l-8 border-sun bg-white p-5">
      <h2 className="text-2xl">Still to do</h2>
      <ul className="mt-1 mb-4 list-disc space-y-1 pl-5">
        {waitingHelp > 0 && <li>{waitingHelp === 1 ? '1 question from a farmer is' : `${waitingHelp} questions from farmers are`} waiting for an answer.</li>}
        {work.map((line) => <li key={line}>{line}</li>)}
      </ul>
      <div className="flex flex-wrap gap-3">
        {waitingHelp > 0 && <Link to="/help" className="btn btn-main">Open help requests</Link>}
        {work.length > 0 && <Link to="/settings" className={`btn ${waitingHelp ? '' : 'btn-main'}`}>Open app settings</Link>}
      </div>
    </section>
  );
}

export function Overview({ me }) {
  const { data, error } = useLoad('/overview');
  if (error) return <Problem>{error}</Problem>;
  if (!data) return <p>Loading</p>;
  const shown = data.districts.slice(0, 11);
  const rest = data.districts.slice(11).reduce((t, d) => t + d.farmers, 0);
  const opensFarmers = mayDo(me, 'FARMERS', 'HELP');
  const map = plots(rest ? [...shown, { district: 'Other districts', state: '', farmers: rest }] : shown);
  return (
    <div className="space-y-11">
      <section>
        <h1 className="text-4xl">{data.farmers} farmers keep their own record</h1>
        <p className="mt-2 max-w-2xl text-lg">
          {data.active} opened the app in the last 30 days, {data.joined} joined in that time, and together they have added {data.bills} bills.
          {data.paused > 0 && ` ${data.paused} ${data.paused === 1 ? 'account is' : 'accounts are'} paused.`}
        </p>
        <p className="mt-2 text-lg">
          {data.liveNotices ? `${data.liveNotices} ${data.liveNotices === 1 ? 'message is' : 'messages are'} showing in the app now.` : 'No message is showing in the app now.'}{' '}
          {mayDo(me, 'MESSAGES') && <Link to="/messages" className="link">Open messages</Link>}
        </p>
      </section>
      <ToDo me={me} {...data} />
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
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="space-y-10">
          <Share title="Main crop" rows={data.crops} by="crop" total={data.farmers} />
          <Share title="Language of the app" rows={data.languages} by="language" total={data.farmers} />
        </div>
        {mayDo(me) && (
          <section>
            <h2 className="mb-3 text-2xl">What admins did last</h2>
            <Actions actions={data.actions} />
            <Link to="/activity" className="link mt-4 inline-block">See all activity</Link>
          </section>
        )}
      </div>
    </div>
  );
}
