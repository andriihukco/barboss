import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, type Dossier } from './api';
import { Gem } from './Gem';
import { ACTS } from './Overview';
import { age, sourceName, span, when } from './source';

const Box = ({ title, children }: { title: string; children: ReactNode }) => <section className="rounded-xl border border-wood/20 p-3"><h3 className="mb-2 text-lg font-black">{title}</h3>{children}</section>;
const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => <div className="rounded-lg bg-cream-2 p-2.5"><dt className="text-xs font-extrabold text-wood/70">{label}</dt><dd className="break-words text-xl font-black tabular-nums">{value}</dd>{hint && <p className="text-xs font-bold text-wood/60">{hint}</p>}</div>;
const Row = ({ k, v }: { k: string; v: ReactNode }) => <div className="flex justify-between gap-4 border-t border-wood/10 py-1.5 first:border-0"><dt className="font-bold text-wood/70">{k}</dt><dd className="min-w-0 break-words text-right font-extrabold">{v}</dd></div>;
const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const LOOK: Record<string, string> = { gender: 'Стать', outfit: 'Одяг', hair: 'Зачіска', hat: 'Капелюх', glasses: 'Окуляри', beard: 'Борода', extra: 'Додатково', outer: 'Верхній одяг', pet: 'Улюбленець', petName: 'Ім’я улюбленця', skin: 'Шкіра', hairColor: 'Колір волосся', topColor: 'Верх', layerColor: 'Шар', bottomColor: 'Низ', shoeColor: 'Взуття', outerColor: 'Верхній одяг (колір)' };

/** One player on a page of their own: who they are, how they play, where they came from, their money, and the controls. */
export function Player({ id, nicks, onBack, onError, onChanged }: { id: string; nicks: string[]; onBack: () => void; onError: (m: string) => void; onChanged: () => void }) {
  const [d, setD] = useState<Dossier | null>(null), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [wallet, setWallet] = useState(''), [nick, setNick] = useState('');
  const load = useCallback(() => api.player(id).then((x) => { setD(x); setWallet(String(x.profile.wallet)); setNick(x.profile.nick ?? ''); }).catch((e: Error) => { setFailed(true); onError(e.message); }), [id, onError]);
  useEffect(() => { void load(); }, [load]);
  if (!d) return <section className="grid gap-3"><button className="btn btn-ghost w-fit" onClick={onBack}>← До списку</button><p className="font-bold">{failed ? 'Не вдалося відкрити гравця.' : 'Завантажую…'}</p></section>;
  const p = d.profile, name = p.nick || String((p.appearance as { name?: string } | null)?.name ?? '') || 'Без імені', look = Object.entries(p.appearance ?? {}).filter(([k, v]) => LOOK[k] && v !== '' && v != null);
  const run = (job: Promise<unknown>) => { setBusy(true); void job.then(() => Promise.all([load(), onChanged()])).catch((e: Error) => onError(e.message)).finally(() => setBusy(false)); };
  const target = Number(wallet), valid = Number.isInteger(target) && target >= 0 && target <= 10_000_000;
  const nudge = (n: number) => setWallet(String(Math.max(0, p.wallet + n)));
  const newNick = nick.trim(), nickOk = newNick.length >= 1 && newNick.length <= 24;
  return (
    <section className="grid gap-4">
      <button className="btn btn-ghost w-fit" onClick={onBack}>← До списку</button>
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto min-w-0 break-words text-2xl font-black md:text-3xl">{name}{p.vip && <> <Gem size={28} /></>}</h2>
        {nicks.includes(name) && <span className="rounded-full bg-emerald-700 px-3 py-1 text-sm font-black text-white">зараз у барі</span>}
        {p.is_admin && <span className="rounded-full bg-wood px-3 py-1 text-sm font-black text-white">адмін</span>}
        {p.blocked && <span className="rounded-full bg-cherry px-3 py-1 text-sm font-black text-white">заблокований</span>}
        <span className="rounded-full bg-cream-2 px-3 py-1 text-sm font-black">{d.email ? 'зареєстрований' : 'гість'}</span>
      </header>

      <Box title="Керування">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (valid && confirm(`Змінити баланс ${name}: ${p.wallet} → ${target} ₴? Зміна потрапить у виписку гравця.`)) run(api.setWallet(id, target)); }}>
            <label className="grid gap-1 text-sm font-extrabold">Баланс, ₴<input className="field w-40 tabular-nums" inputMode="numeric" value={wallet} onChange={(e) => setWallet(e.target.value.replace(/\D/g, ''))} aria-invalid={!valid} /></label>
            {[-100, 100, 1000].map((n) => <button type="button" key={n} className="chip" onClick={() => nudge(n)}>{n > 0 ? '+' : ''}{n}</button>)}
            <button className="btn btn-primary" disabled={busy || !valid || target === p.wallet}>Змінити баланс</button>
          </form>
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (nickOk && newNick !== p.nick && confirm(`Змінити ім’я: ${name} → ${newNick}?`)) run(api.setNick(id, newNick)); }}>
            <label className="grid gap-1 text-sm font-extrabold">Ім’я в барі<input className="field w-48" maxLength={24} value={nick} onChange={(e) => setNick(e.target.value)} aria-invalid={!nickOk} aria-describedby="nick-rule" /></label>
            <button className="btn btn-primary" disabled={busy || !nickOk || newNick === p.nick}>Змінити ім’я</button>
          </form>
          <button className="btn btn-ghost" aria-pressed={p.vip} disabled={busy} onClick={() => run(api.setVip(id, !p.vip))}><Gem size={16} /> {p.vip ? 'Забрати VIP' : 'Зробити VIP'}</button>
          <button className="btn btn-ghost" disabled={busy} onClick={() => run(api.block(id, !p.blocked))}>{p.blocked ? 'Розблокувати' : 'Заблокувати'}</button>
          <button className="btn btn-ghost" disabled={busy} onClick={() => { if (confirm(p.is_admin ? `Забрати роль адміна у ${name}?` : `Зробити ${name} адміном?`)) run(api.setRole(id, !p.is_admin)); }}>{p.is_admin ? 'Забрати адміна' : 'Зробити адміном'}</button>
        </div>
        <p className="mt-2 text-xs font-bold text-wood/65">Новий баланс гравець побачить після оновлення сторінки.</p>
        <p id="nick-rule" className="text-xs font-bold text-wood/65">Ім’я: від 1 до 24 символів, без обмежень гравця і без очікування. Наприклад A, M, J.</p>
      </Box>

      <dl className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4" aria-label="Показники">
        <Stat label="Вік акаунта" value={age(p.created_at)} hint={`створено ${when(p.created_at)}`} />
        <Stat label="Був у грі" value={when(p.seen_at)} />
        <Stat label="Середній час у грі" value={d.play.sessions ? span(d.play.avg) : '—'} hint={d.play.sessions ? `за один захід; заходів: ${d.play.sessions}` : 'ще не записано'} />
        <Stat label="Загалом у грі" value={d.play.sessions ? span(d.play.total) : '—'} hint={d.play.sessions ? `за 7 днів: ${span(d.play.week)}` : undefined} />
        <Stat label="Найдовший захід" value={d.play.sessions ? span(d.play.longest) : '—'} hint={d.play.last != null ? `останній: ${span(d.play.last)}` : undefined} />
        <Stat label="Візитів" value={d.visits.count} hint={`різних днів: ${d.visits.days}`} />
        <Stat label="Час у грі за активний день" value={d.visits.days && d.play.sessions ? span(d.play.total / d.visits.days) : '—'} />
        <Stat label="Привів друзів" value={d.invited_count} />
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <Box title="Звідки прийшов">
          <dl><Row k="Джерело" v={sourceName(d.source)} />{d.source_detail && <Row k="Деталі" v={d.source_detail} />}{d.invited_by !== null && <Row k="Запросив" v={d.invited_by || 'Без імені'} />}
            <Row k="Перший візит" v={when(d.visits.first)} /><Row k="Останній візит" v={when(d.visits.last)} /><Row k="Пристрої" v={d.visits.devices.join(', ') || '—'} /></dl>
        </Box>
        <Box title="Профіль">
          <dl><Row k="Ім’я в барі" v={name} /><Row k="Пошта" v={d.email ?? 'немає'} /><Row k="Аура" v={`★ ${p.aura}`} /><Row k="Місто" v={p.city || '—'} /><Row k="Вік" v={p.age ?? '—'} /><Row k="Риса" v={p.trait || '—'} /><Row k="Про себе" v={p.bio || '—'} /><Row k="Речей у шафі" v={p.owned?.length ?? 0} /></dl>
        </Box>
        <Box title="Персонаж">
          {look.length ? <dl>{look.map(([k, v]) => <Row key={k} k={LOOK[k]} v={isColor(v) ? <span className="inline-flex items-center gap-2"><i className="inline-block h-4 w-4 border border-wood/40" style={{ background: v }} />{v}</span> : String(v)} />)}</dl> : <p className="font-bold text-wood/70">Персонаж ще не створений.</p>}
        </Box>
        <Box title="Гроші">
          <dl className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3"><Stat label="Баланс" value={`${p.wallet} ₴`} /><Stat label="Зароблено" value={d.money.income} /><Stat label="Витрачено" value={d.money.spent} /></dl>
          {d.money.recent.length === 0 ? <p className="font-bold text-wood/70">Операцій ще немає.</p> : <div className="max-h-64 overflow-auto"><table className="w-full min-w-[360px] text-left text-sm"><thead><tr><th>Коли</th><th>Що</th><th className="text-right">Сума</th><th className="text-right">Баланс</th></tr></thead>
            <tbody>{d.money.recent.map((t, i) => <tr key={i}><td>{when(t.created_at)}</td><td>{t.kind}{t.note && t.kind !== 'admin_set_wallet' ? `: ${t.note}` : ''}</td><td className={`text-right tabular-nums ${t.amount < 0 ? 'text-cherry' : ''}`}>{t.amount > 0 ? '+' : ''}{t.amount}</td><td className="text-right tabular-nums">{t.balance}</td></tr>)}</tbody></table></div>}
        </Box>
      </div>

      <Box title="Що робив у барі">
        {Object.keys(d.acts).length ? <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{Object.entries(d.acts).map(([k, n]) => <Stat key={k} label={ACTS.find(([a]) => a === k)?.[1] ?? k} value={n} />)}</dl> : <p className="font-bold text-wood/70">Дій ще не записано.</p>}
      </Box>
      <Box title="Останні візити">
        {d.visits.recent.length === 0 ? <p className="font-bold text-wood/70">Візитів ще немає.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-sm"><thead><tr><th>Коли</th><th>Пристрій</th><th>Тип</th><th>Місце</th></tr></thead>
          <tbody>{d.visits.recent.map((v, i) => <tr key={i}><td>{when(v.created_at)}</td><td>{v.device}</td><td>{v.kind}</td><td>{v.place || '—'}</td></tr>)}</tbody></table></div>}
      </Box>
    </section>
  );
}
