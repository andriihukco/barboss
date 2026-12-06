import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Gem } from './Gem';
import { sourceName } from './source';
import { api, type BulkAction, type PeopleKind, type Person, type Visit } from './api';

const date = (iso: string) => new Date(iso).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const BULK: [BulkAction, string, (n: number) => string | null][] = [
  ['block', 'Заблокувати', () => null], ['unblock', 'Розблокувати', () => null],
  ['vip', 'Зробити VIP', () => null], ['unvip', 'Забрати VIP', () => null],
  ['admin', 'Зробити адмінами', (n) => `Зробити адмінами: ${n}? Вони зможуть відкривати адмінку, блокувати гравців і міняти зали.`],
  ['member', 'Забрати адміна', (n) => `Забрати роль адміна у вибраних (${n})?`],
  ['remove', 'Видалити', (n) => `Видалити вибраних гравців (${n})? Вони почнуть гру спочатку. Адмінів це не торкнеться.`],
];
const KINDS: Record<PeopleKind, string> = { all: 'Усі', registered: 'Зареєстровані', guest: 'Гості', admin: 'Адміни', blocked: 'Заблоковані', vip: 'VIP' };
const Table = ({ head, children }: { head: ReactNode[]; children: ReactNode }) => <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left"><thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;

/** Players, guests and admins in one list, and the visit log beside it. */
export function People({ onError, onOpen }: { onError: (t: string) => void; onOpen: (id: string) => void }) {
  const [view, setView] = useState<'people' | 'visits'>('people');
  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Що показати">
        <button className="chip" aria-pressed={view === 'people'} onClick={() => setView('people')}>Гравці</button>
        <button className="chip" aria-pressed={view === 'visits'} onClick={() => setView('visits')}>Візити (останні 100)</button>
      </div>
      {view === 'people' ? <List onError={onError} onOpen={onOpen} /> : <Visits onError={onError} />}
    </section>
  );
}

function List({ onError, onOpen }: { onError: (t: string) => void; onOpen: (id: string) => void }) {
  const [rows, setRows] = useState<Person[] | null>(null), [total, setTotal] = useState(0), [search, setSearch] = useState(''), [kind, setKind] = useState<PeopleKind>('all'), [page, setPage] = useState(0), [busy, setBusy] = useState(false), [picked, setPicked] = useState<Set<string>>(new Set());
  const load = useCallback(() => void api.people(search, kind, page).then((r) => { setRows(r.rows); setTotal(r.total); }).catch((e: Error) => { setRows((x) => x ?? []); onError(e.message); }), [search, kind, page, onError]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  // A new list is a new choice: rows that are no longer on screen are never acted on.
  useEffect(() => { setPicked(new Set()); }, [search, kind, page]);
  const all = !!rows?.length && rows.every((u) => picked.has(u.id)), pickAll = () => setPicked(all ? new Set() : new Set(rows?.map((u) => u.id)));
  const flip = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const bulk = (action: BulkAction, ask: string | null) => { if (ask && !confirm(ask)) return; run(api.bulk([...picked], action).then(() => setPicked(new Set()))); };
  const [wipe, setWipe] = useState(false), [word, setWord] = useState('');
  const run = (p: Promise<unknown>) => { setBusy(true); void p.then(load).catch((e: Error) => onError(e.message)).finally(() => setBusy(false)); };
  const wipeAll = () => run(api.removeUsers(null).then(() => { setWipe(false); setWord(''); }));
  const role = (u: Person) => (u.is_admin ? 'Адмін' : u.registered ? 'Гравець' : 'Гість');
  const tick = (u: Person) => <label className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center"><input type="checkbox" className="h-5 w-5" aria-label={`Вибрати: ${u.name || 'без імені'}`} checked={picked.has(u.id)} onChange={() => flip(u.id)} /></label>;
  const name = (u: Person) => <>{u.name || 'Без імені'}{u.vip && <> <Gem size={16} /></>}{u.blocked && <span className="ml-2 rounded bg-cherry px-1.5 py-0.5 text-xs text-white">заблокований</span>}</>;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Тип гравців">
        {(Object.keys(KINDS) as PeopleKind[]).map((k) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => { setKind(k); setPage(0); }}>{KINDS[k]}</button>)}
        <input type="search" aria-label="Пошук за ім’ям" placeholder="Пошук за ім’ям" className="field w-full sm:ml-auto sm:max-w-xs" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
      </div>
      <div className="flex min-h-11 items-center justify-between gap-2">
        <p className="text-sm font-bold text-wood/75">Знайдено: {total.toLocaleString('uk-UA')}</p>
        {!!rows?.length && <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold md:hidden"><input type="checkbox" className="h-5 w-5" checked={all} onChange={pickAll} />Вибрати всіх</label>}
      </div>
      {!rows ? <p className="font-bold">Завантажую…</p> : !rows.length ? <p className="font-bold">Нікого не знайдено.</p> : (
        <>
          <ul className="grid gap-2 md:hidden">{rows.map((u) => (
            <li key={u.id} className={`flex items-start gap-1 rounded-xl border p-1 ${picked.has(u.id) ? 'border-wood bg-gold/15' : 'border-wood/20'}`}>
              {tick(u)}
              <button className="min-h-11 min-w-0 flex-1 py-1.5 pr-2 text-left" onClick={() => onOpen(u.id)}>
                <b className="block break-words">{name(u)}</b>
                <span className="block text-sm font-bold text-wood/70">{[role(u), sourceName(u.source), `${u.wallet} ₴`, u.hall && `зала №${u.hall}`].filter(Boolean).join(' · ')}</span>
                <span className="block text-xs font-bold text-wood/60">був {date(u.seen_at)} · візитів {u.visits}</span>
              </button>
            </li>))}</ul>
          <div className="hidden md:block">
            <Table head={[<label key="all" className="grid h-11 w-11 cursor-pointer place-items-center"><input type="checkbox" className="h-5 w-5" aria-label="Вибрати всіх на сторінці" checked={all} onChange={pickAll} /></label>, 'Ім’я', 'Роль', 'Звідки', 'Гаманець', 'Зала', 'Візитів', 'Був у грі', 'Реєстрація']}>{rows.map((u) => (
              <tr key={u.id} className={picked.has(u.id) ? 'bg-gold/15' : ''}>
                <td className="!py-0">{tick(u)}</td>
                <td className="font-extrabold"><button className="min-h-11 text-left underline decoration-wood/30 underline-offset-2 hover:decoration-wood" onClick={() => onOpen(u.id)}>{u.name || 'Без імені'}</button>{u.vip && <> <Gem size={16} /></>}{u.blocked && <span className="ml-2 rounded bg-cherry px-1.5 py-0.5 text-xs text-white">заблокований</span>}</td>
                <td>{role(u)}</td><td>{sourceName(u.source)}</td>
                <td className="tabular-nums">{u.wallet} ₴</td><td>{u.hall ? `№${u.hall}` : ''}</td><td className="tabular-nums">{u.visits}</td><td>{date(u.seen_at)}</td><td>{date(u.created_at)}</td>
              </tr>))}</Table>
          </div>
        </>
      )}
      {/* The actions follow the selection and stay at the bottom of the screen, under the thumb. */}
      {picked.size > 0 && (
        <div role="toolbar" aria-label="Дії над вибраними" className="sticky bottom-2 z-10 grid gap-2 rounded-xl border-2 border-wood bg-cream p-2 shadow-lg">
          <div className="flex items-center justify-between gap-2"><b>Вибрано: {picked.size}</b><button className="chip" onClick={() => setPicked(new Set())}>Скасувати вибір</button></div>
          <div className="flex gap-2 overflow-x-auto pb-1 md:flex-wrap">{BULK.map(([a, label, ask]) => <button key={a} className="btn btn-ghost shrink-0" disabled={busy} onClick={() => bulk(a, ask(picked.size))}>{label}</button>)}</div>
        </div>
      )}
      <div className="flex gap-2">{page > 0 && <button className="chip" onClick={() => setPage(page - 1)}>Назад</button>}{(page + 1) * 50 < total && <button className="chip" onClick={() => setPage(page + 1)}>Далі</button>}</div>
      <div className="mt-4 border-t border-wood/15 pt-3">
        {!wipe ? <button className="btn btn-ghost" onClick={() => setWipe(true)}>Видалити всіх гравців…</button> : (
          <form className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-cherry p-2" onSubmit={(e) => { e.preventDefault(); if (word === 'ВИДАЛИТИ') wipeAll(); }}>
            <span className="text-sm font-bold">Усі гравці, крім адмінів, почнуть гру спочатку. Введіть ВИДАЛИТИ:</span>
            <input aria-label="Підтвердження" className="field w-32" value={word} onChange={(e) => setWord(e.target.value)} />
            <button className="btn btn-primary" disabled={busy || word !== 'ВИДАЛИТИ'}>{busy ? 'Видаляю…' : 'Видалити всіх'}</button>
            <button type="button" className="chip" onClick={() => { setWipe(false); setWord(''); }}>Скасувати</button>
          </form>
        )}
      </div>
    </>
  );
}

function Visits({ onError }: { onError: (t: string) => void }) {
  const [list, setList] = useState<Visit[] | null>(null);
  useEffect(() => { void api.visits().then(setList).catch((e: Error) => onError(e.message)); }, [onError]);
  if (!list) return <p className="opacity-70">Завантажую…</p>;
  if (!list.length) return <p className="opacity-70">Візитів ще немає.</p>;
  return <Table head={['Коли', 'Ім’я', 'Пристрій', 'Тип', 'Місце', 'Адреса (IP)']}>{list.map((v) => <tr key={v.id}><td>{date(v.created_at)}</td><td className="font-extrabold">{v.name || 'Без імені'}</td><td>{v.device}</td><td>{v.kind}</td><td>{v.place || '—'}</td><td>{v.first ? 'нова' : `вже бувала${v.players_on_ip > 1 ? `, гравців: ${v.players_on_ip}` : ''}`}</td></tr>)}</Table>;
}
