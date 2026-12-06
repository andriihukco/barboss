import { useEffect, useMemo, useState } from 'react';
import { library, orderNumber, sub as libSub, type LibSong } from '../net/library';
import { CAROLS } from '../game/carols';
import { HITS } from '../game/hits';
import { SONG_LIMIT, SONG_PRICE, type JukeboxState } from '../game/queue';
import { THEME } from '../game/theme';
import type { Heard } from './hitplayer';
import './dvd.css';
import './jukebox.css';

type Tab = 'xmas' | 'bar' | 'all' | 'a' | 'b' | 'c';
const TABS: [Tab, string, number, number][] = [['all', 'Усі хіти', 0, 3000], ['a', '1991–1999', 1991, 1999], ['b', '2000–2009', 2000, 2009], ['c', '2010–2021', 2010, 2021]];
const lower = (s: string) => s.toLocaleLowerCase('uk');
interface Row { n: number; title: string; sub: string }

/**
 * The music machine of the hall, full screen like the karaoke: songs on the left, what plays and who is waiting on the right.
 * Songs are bought with money only and play in turn for everybody; when nobody has paid, the bar's own music plays (carols at Christmas).
 */
export function Jukebox({ state, heard, wallet, muted, busy, error, onOrder, onMute, onClose }: {
  state: JukeboxState | null; heard: Heard | null; wallet: number; muted: boolean;
  /** The number of the song being paid for right now. */
  busy: number | null; error: string; onOrder: (hit: number) => void; onMute: () => void; onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>(THEME.christmas ? 'xmas' : 'all'), [q, setQ] = useState(''), [sel, setSel] = useState<number | null>(null);
  const [own, setOwn] = useState<LibSong[]>([]);
  useEffect(() => { let on = true; void library().then((l) => on && setOwn(l.filter((s) => s.for_jukebox))); return () => { on = false; }; }, []);
  const tabs: [Tab, string][] = [...(THEME.christmas ? [['xmas', 'Різдво'] as [Tab, string]] : []), ...(own.length ? [['bar', 'Бібліотека бару'] as [Tab, string]] : []), ...TABS.map(([t, name]) => [t, name] as [Tab, string])];
  const rows = useMemo<Row[]>(() => {
    if (tab === 'xmas') return CAROLS.map((c) => ({ n: c.n, title: c.title, sub: c.artist }));
    if (tab === 'bar') return own.filter((s) => !q || lower(`${s.title} ${s.artist}`).includes(lower(q))).map((s) => ({ n: orderNumber(s), title: s.title, sub: [libSub(s), s.category].filter(Boolean).join(' · ') }));
    const [, , from, to] = TABS.find((t) => t[0] === tab)!;
    return HITS.filter((h) => h.apple && h.year >= from && h.year <= to && (!q || lower(`${h.title} ${h.artist}`).includes(lower(q)))).map((h) => ({ n: h.n, title: h.title, sub: `${h.artist}, ${h.year}` }));
  }, [tab, q, own]);
  const mine = state?.mine ?? 0, full = mine >= SONG_LIMIT, poor = wallet < SONG_PRICE, now = state?.now ?? null, pick = rows.find((r) => r.n === sel) ?? null;
  const why = full ? `У вас уже ${SONG_LIMIT} пісні в черзі` : poor ? 'Не вистачає гривень' : '';
  return (
    <section role="dialog" aria-modal="true" aria-label="Музичний автомат" className="dvd jukebox">
      <header className="dvd-head">
        <span className="dvd-disc" aria-hidden />
        <h2 className="dvd-logo mr-auto"><small>BARBOSS</small>МУЗИЧНИЙ АВТОМАТ</h2>
        <span className="font-black" aria-live="polite">{wallet} ₴</span>
        <button className="dvd-btn" onClick={onClose}>✕ Закрити</button>
      </header>
      <div className="dvd-tabs" role="tablist" aria-label="Розділи музики">
        {tabs.map(([t, name]) => <button key={t} role="tab" aria-selected={tab === t} className="dvd-btn" onClick={() => { setTab(t); setQ(''); setSel(null); }}>{name}</button>)}
      </div>
      <div className="dvd-main">
        <div className="dvd-col">
          {tab !== 'xmas' && <input className="dvd-search mb-3" placeholder="Пісня або виконавець" aria-label="Пошук пісні" value={q} onChange={(e) => setQ(e.target.value)} />}
          <div className="dvd-list" role="listbox" aria-label="Пісні">
            {rows.map((r) => (
              <button key={r.n} role="option" aria-selected={r.n === sel} className="dvd-item" onClick={() => setSel(r.n)} onDoubleClick={() => !busy && !full && !poor && onOrder(r.n)}>
                <span className="num">{tab === 'xmas' || tab === 'bar' ? '•' : String(r.n).padStart(2, '0')}</span><span className="t">{r.title}<small>{r.sub}</small></span>
              </button>
            ))}
            {!rows.length && <p className="p-3 text-sm font-bold">Нічого не знайдено</p>}
          </div>
        </div>
        <aside className="dvd-side">
          <section className="dvd-card" aria-label="Зараз грає">
            <div className="dvd-art" aria-hidden>{heard?.found?.art ? <img src={heard.found.art} alt="" /> : now?.carol ? '🔔' : '🎵'}</div>
            <div className="min-w-0 flex-1">
              <h3 className="dvd-h">Зараз грає</h3>
              <b className="block truncate text-lg">{now ? now.title : 'Тиша'}</b>
              <span className="block truncate text-sm font-semibold">{now ? `${now.artist}${now.src === 'paid' ? ` · замовив(ла) ${now.by}` : ' · музика бару'}` : 'Автомат чекає'}</span>
              <button className="dvd-btn mt-2" aria-pressed={!muted} onClick={onMute}>{muted ? 'Увімкнути звук' : 'Вимкнути звук'}</button>
            </div>
          </section>
          <section className="dvd-card" style={{ display: 'block' }} aria-label="Замовлення">
            <h3 className="dvd-h">Замовлення</h3>
            {error && <p role="alert" className="dvd-notice">{error}</p>}
            {pick ? <p className="mb-2 font-bold">{pick.title}<small className="block text-sm font-semibold opacity-75">{pick.sub}</small></p> : <p className="mb-2 text-sm font-bold opacity-75">Оберіть пісню ліворуч. Вона коштує {SONG_PRICE} ₴ і грає для всієї зали по черзі.</p>}
            <button className="dvd-btn dvd-go w-full" style={{ minHeight: 54, fontSize: 18 }} disabled={!pick || busy !== null || full || poor} onClick={() => pick && onOrder(pick.n)}>{busy !== null ? 'Оплата…' : `Замовити за ${SONG_PRICE} ₴`}</button>
            {why && <p className="dvd-fine">{why}</p>}
          </section>
          <section className="dvd-card" style={{ display: 'block' }} aria-label="Черга пісень">
            <h3 className="dvd-h">Черга ({state?.queue.length ?? 0})</h3>
            <ol className="dvd-queue-list">
              {state?.queue.map((s, i) => <li key={s.id}><span className="n">{i + 1}</span><span className="min-w-0 flex-1"><b className="block truncate">{s.title}</b><small>{s.artist} · {s.mine ? 'ваша' : s.by}</small></span></li>)}
              {!state?.queue.length && <li><span className="empty">Черга порожня. Замовте першу пісню</span></li>}
            </ol>
          </section>
        </aside>
      </div>
    </section>
  );
}
