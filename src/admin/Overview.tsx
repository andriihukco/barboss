import { useEffect, useState } from 'react';
import { api, type Activity, type Overview as Data, type SourceRow, type Stats } from './api';
import { sourceName, span } from './source';

const n = (v: number) => v.toLocaleString('uk-UA');
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');

/** One number with a plain sentence under it that says what it means. */
function Card({ label, value, hint, tone }: { label: string; value: string; hint: string; tone?: 'warn' }) {
  return (
    <div className={`rounded-xl border p-3 ${tone === 'warn' ? 'border-cherry bg-cherry/5' : 'border-wood/20'}`}>
      <dt className="text-sm font-extrabold text-wood/80">{label}</dt>
      <dd className="text-3xl font-black tabular-nums">{value}</dd>
      <p className="mt-1 text-xs font-bold text-wood/65">{hint}</p>
    </div>
  );
}

/** New and returning players by day: two bars per day on one scale, so a quiet day and a busy day look different. */
function Days({ days }: { days: Stats['days'] }) {
  const top = Math.max(1, ...days.flatMap((d) => [d.joined, d.active])), H = 90;
  return (
    <figure className="rounded-xl border border-wood/20 p-3">
      <figcaption className="mb-2 flex flex-wrap items-center gap-x-4 text-sm font-extrabold">Останні 14 днів
        <span className="flex items-center gap-1 text-xs font-bold"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-cherry" />нові гравці</span>
        <span className="flex items-center gap-1 text-xs font-bold"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-wood/60" />заходили в гру</span>
      </figcaption>
      <svg viewBox={`0 0 ${days.length * 24} ${H + 18}`} className="w-full max-w-2xl" role="img" aria-label="Нові гравці та активні гравці за днями">
        {days.map((d, i) => (
          <g key={d.day} transform={`translate(${i * 24 + 2} 0)`}>
            <rect x={0} width={9} y={H - (d.active / top) * H} height={(d.active / top) * H} rx={1.5} className="fill-wood/60"><title>{`${d.day}: заходили ${d.active}`}</title></rect>
            <rect x={10} width={9} y={H - (d.joined / top) * H} height={(d.joined / top) * H} rx={1.5} className="fill-cherry"><title>{`${d.day}: нові ${d.joined}`}</title></rect>
            <text x={10} y={H + 13} textAnchor="middle" className="fill-wood/70" fontSize={7}>{d.day.slice(8)}</text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

/** Where players come from, and how well each group sticks. */
function Sources({ rows }: { rows: SourceRow[] }) {
  const total = rows.reduce((a, r) => a + r.players, 0) || 1;
  return (
    <section className="rounded-xl border border-wood/20 p-3" aria-label="Звідки приходять гравці">
      <h2 className="mb-1 text-lg font-black">Звідки приходять гравці</h2>
      <p className="mb-2 text-xs font-bold text-wood/65">Джерело запам’ятовується при першому заході: за сайтом, з якого перейшли, міткою в посиланні (utm_source) або застосунком. Instagram і Threads часто не передають сайт, тоді джерело визначається за застосунком. «Повернулися» — заходили не один раз. Час — середній за один захід.</p>
      <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left"><thead><tr><th>Джерело</th><th>Гравців</th><th>Частка</th><th>З поштою</th><th>Повернулися</th><th>Середній захід</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.source}><td className="font-extrabold">{sourceName(r.source)}</td><td className="tabular-nums">{n(r.players)}</td>
          <td className="tabular-nums"><span className="mr-2 inline-block h-2 bg-cherry align-middle" style={{ width: `${Math.max(2, (r.players / total) * 80)}px` }} />{pct(r.players, total)}</td>
          <td className="tabular-nums">{pct(r.registered, r.players)}</td><td className="tabular-nums">{pct(r.returning, r.players)}</td><td className="tabular-nums">{r.avg_seconds ? span(r.avg_seconds) : '—'}</td></tr>)}</tbody></table></div>
    </section>
  );
}

/** What the guests did, in words the owner uses. */
export const ACTS: [string, string][] = [['cocktail', 'Коктейлів випито'], ['soft_drink', 'Напоїв з сумки'], ['coffee', 'Кави випито'], ['cigarette', 'Цигарок викурено'], ['snack', 'Грінок з’їдено'], ['song_sung', 'Пісень проспівано'], ['song_ordered', 'Пісень замовлено'], ['piano_played', 'Мелодій на піаніно'], ['game_won', 'Виграно ігор'], ['dishes_washed', 'Посуду вимито'], ['dice', 'Кісток кинуто']];

function Who({ online }: { online: NonNullable<Data['online']> }) {
  return (
    <section className="rounded-xl border border-wood/20 p-3" aria-label="Хто зараз у барі">
      <h2 className="text-lg font-black">Хто зараз у барі ({online.length})</h2>
      {online.length === 0 ? <p className="font-bold text-wood/70">Нікого немає.</p> : <ul className="mt-2 flex flex-wrap gap-2">{online.map((p) => <li key={p.id} className="rounded-full border border-wood/20 px-3 py-1 font-bold">{p.nick} <small className="text-wood/60">зала {p.hall}{p.mic ? ' · 🎤' : ''}</small></li>)}</ul>}
    </section>
  );
}

export function Overview({ data, online, onError, onGo }: { data: Data | null; online: number; onError: (m: string) => void; onGo: (tab: 'people' | 'ads' | 'rooms') => void }) {
  const [s, setS] = useState<Stats | null>(null), [a, setA] = useState<Activity | null>(null), [src, setSrc] = useState<SourceRow[] | null>(null);
  useEffect(() => { void api.stats().then(setS).catch((e: Error) => onError(e.message)); void api.activity().then(setA).catch(() => undefined); void api.sources().then(setSrc).catch(() => undefined); }, [onError]);
  if (!s) return <p className="font-bold">Завантажую статистику…</p>;
  const needs: { text: string; go: 'people' | 'ads' | 'rooms' }[] = [];
  if (s.bids_waiting) needs.push({ text: `Рекламних заявок чекає перевірки: ${s.bids_waiting}`, go: 'ads' });
  if (s.blocked) needs.push({ text: `Заблокованих гравців: ${s.blocked}`, go: 'people' });
  return (
    <section className="grid gap-4">
      {needs.length > 0 && <ul className="grid gap-2" aria-label="Потребує уваги">{needs.map((x) => <li key={x.text}><button className="btn btn-ghost w-full justify-start text-left" onClick={() => onGo(x.go)}>⚠ {x.text} →</button></li>)}</ul>}
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card label="Зараз у грі" value={n(online)} hint={data?.halls.length ? `у залах: ${data.halls.map((h) => `№${h.hall} — ${h.people}`).join(', ')}` : 'у залах нікого немає'} />
        <Card label="Усього гравців" value={n(s.players)} hint={`з них зареєстровані (з поштою): ${n(s.registered)}, ${pct(s.registered, s.players)}. Решта — гості: їх легко втратити`} />
        <Card label="Нові за 7 днів" value={n(s.new_week)} hint={`за добу: ${n(s.new_today)}. Це ріст: від нього відкриваються зали`} />
        <Card label="Активні за 7 днів" value={n(s.active_week)} hint={`${pct(s.active_week, s.players)} усіх гравців; за добу заходили ${n(s.active_today)}`} />
        <Card label="Повернулися за 7 днів" value={n(s.returning_week)} hint={`гравців, що заходили не вперше. Візитів за тиждень: ${n(s.visits_week)}`} />
        <Card label="Гроші в гаманцях" value={`${n(s.wallets)} ₴`} hint="ігрова валюта, яку гравці ще не витратили" />
        <Card label="Дохід від реклами" value={`${n(s.income)} грн`} hint={`за 7 днів: ${n(s.income_week)} грн. Рекламу зараз показують: ${s.bids_live}`} />
        <Card label="Чекають перевірки" value={n(s.bids_waiting)} hint="рекламні заявки без рішення" tone={s.bids_waiting ? 'warn' : undefined} />
      </dl>
      {data?.online && <Who online={data.online} />}
      {a && (
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Що робили гості">
          <Card label="Гостей за весь час" value={n(a.guests_all)} hint="різних гравців, що хоч раз зайшли" />
          <Card label="Гостей сьогодні" value={n(a.guests_today)} hint="різних гравців від півночі (Київ)" />
          {ACTS.filter(([k]) => a.kinds[k]).map(([k, label]) => <Card key={k} label={label} value={n(a.kinds[k].all)} hint={`сьогодні: ${n(a.kinds[k].today)}`} />)}
        </dl>
      )}
      {a && ACTS.every(([k]) => !a.kinds[k]) && <p className="text-xs font-bold text-wood/65">Лічильники дій почали рахувати від цього випуску: раніше дії не записувалися.</p>}
      <Days days={s.days} />
      {src && src.length > 0 && <Sources rows={src} />}
      <p className="text-xs font-bold text-wood/65">Гравець — це профіль у грі. Гість — гравець без пошти. Візит — один вхід у гру. Адмінів: {s.admins}.</p>
    </section>
  );
}
