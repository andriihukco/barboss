import { useEffect, useMemo, useRef, useState } from 'react';
import { library, orderNumber, sub as libSub, type LibSong } from '../net/library';
import { post } from '../net/api';
import { CAROLS } from '../game/carols';
import { HITS } from '../game/hits';
import { MAX_PLAY, PREVIEW_SECONDS, SONG_LIMIT, SONG_PRICE, type JukeboxState } from '../game/queue';
import { THEME } from '../game/theme';
import type { Heard } from './hitplayer';
import { Volume } from './Volume';
import './dvd.css';
import './jukebox.css';
import './volume.css';

type Tab = 'xmas' | 'bar' | 'all' | 'a' | 'b' | 'c';
const TABS: [Tab, string, number, number][] = [['all', 'Усі хіти', 0, 3000], ['a', '1991–1999', 1991, 1999], ['b', '2000–2009', 2000, 2009], ['c', '2010–2021', 2010, 2021]];
const lower = (s: string) => s.toLocaleLowerCase('uk');
const length = (s: number) => (s < 60 ? `${s} с` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);
interface Row { n: number; title: string; sub: string; sec: number }

/** The admin's switches for the whole hall. The server checks the admin's role; a player never sees them. */
export interface HallSound { onSet: (p: { playing?: boolean; volume?: number }) => Promise<unknown>; onSkip: () => Promise<unknown> }
/** The admin's calls, through the player's own sign-in. */
export const hallSound: HallSound = {
  onSet: (p) => post('admin/library/playlist', p),
  onSkip: () => post('admin/library/skip'),
};

/**
 * The music machine of the hall. The list of songs takes the screen; what plays sits small at the top; ordering is fixed at the bottom.
 * Ordering is for the whole hall. The sound settings say plainly what is only yours and what changes for everybody.
 */
export function Jukebox({ state, heard, wallet, muted, busy, error, onOrder, onMute, onClose, musicVol, onMusicVol, admin, startSound = false }: {
  state: JukeboxState | null; heard: Heard | null; wallet: number; muted: boolean;
  /** The number of the song being paid for right now. */
  busy: number | null; error: string; onOrder: (hit: number) => void; onMute: () => void; onClose: () => void;
  /** The player's own music volume (their sound mixer), 0 to 1. */
  musicVol: number; onMusicVol: (v: number) => void;
  /** Only for admins: the hall's switches. */
  admin?: HallSound;
  /** Opens with the sound settings shown (for the stories). */
  startSound?: boolean;
}) {
  const [tab, setTab] = useState<Tab>(THEME.christmas ? 'xmas' : 'all'), [q, setQ] = useState(''), [sel, setSel] = useState<number | null>(null);
  const [own, setOwn] = useState<LibSong[]>([]), [sound, setSound] = useState(startSound);
  useEffect(() => { let on = true; void library().then((l) => on && setOwn(l.filter((s) => s.for_jukebox))).catch(() => undefined); return () => { on = false; }; }, []);
  const tabs: [Tab, string][] = [...(THEME.christmas ? [['xmas', 'Різдво'] as [Tab, string]] : []), ...(own.length ? [['bar', 'Бібліотека бару'] as [Tab, string]] : []), ...TABS.map(([t, name]) => [t, name] as [Tab, string])];
  const rows = useMemo<Row[]>(() => {
    if (tab === 'xmas') return CAROLS.map((c) => ({ n: c.n, title: c.title, sub: c.artist, sec: PREVIEW_SECONDS }));
    if (tab === 'bar') return own.filter((s) => !q || lower(`${s.title} ${s.artist}`).includes(lower(q))).map((s) => ({ n: orderNumber(s), title: s.title, sub: [libSub(s), s.category].filter(Boolean).join(' · '), sec: Math.max(10, Math.min(MAX_PLAY, Math.round(s.duration) || 30)) }));
    const [, , from, to] = TABS.find((t) => t[0] === tab)!;
    return HITS.filter((h) => h.apple && h.year >= from && h.year <= to && (!q || lower(`${h.title} ${h.artist}`).includes(lower(q)))).map((h) => ({ n: h.n, title: h.title, sub: `${h.artist}, ${h.year}`, sec: PREVIEW_SECONDS }));
  }, [tab, q, own]);
  const mine = state?.mine ?? 0, full = mine >= SONG_LIMIT, poor = wallet < SONG_PRICE, now = state?.now ?? null, pick = rows.find((r) => r.n === sel) ?? null;
  const waiting = state?.queue.length ?? 0, next = state?.queue[0];
  const why = error || (full ? `У вас уже ${SONG_LIMIT} пісні в черзі` : poor ? `Не вистачає ${SONG_PRICE - wallet} ₴` : '');
  const nowLine = now ? `${now.artist}${now.src === 'paid' ? ` · замовив(ла) ${now.by}` : ' · музика бару'}` : state?.barOn === false ? 'Музику бару вимкнено' : 'Автомат чекає';
  return (
    <section role="dialog" aria-modal="true" aria-label="Музичний автомат" className="dvd jukebox jb">
      <header className="jb-head">
        <span className="dvd-disc" aria-hidden />
        <h2 className="dvd-logo jb-logo"><small>BARBOSS</small>МУЗИЧНИЙ АВТОМАТ</h2>
        <span className="jb-wallet" aria-label={`Гаманець: ${wallet} гривень`}>{wallet} ₴</span>
        <button className="dvd-btn jb-x" aria-label="Закрити" onClick={onClose}>✕</button>
      </header>

      <div className="jb-now" aria-label="Зараз грає">
        <div className="dvd-art jb-art" aria-hidden>{heard?.found?.art ? <img src={heard.found.art} alt="" /> : now?.carol ? '🔔' : '♪'}</div>
        <div className="min-w-0 flex-1">
          <b className="jb-title">{now ? now.title : 'Тиша'}</b>
          <span className="jb-sub">{nowLine}</span>
        </div>
        <button className="dvd-btn jb-sound" aria-haspopup="dialog" aria-expanded={sound} onClick={() => setSound(true)}>{muted ? 'Звук вимкнено' : 'Звук'}</button>
      </div>

      <div className="dvd-tabs jb-tabs" role="tablist" aria-label="Розділи музики">
        {tabs.map(([t, name]) => <button key={t} role="tab" aria-selected={tab === t} className="dvd-btn" onClick={() => { setTab(t); setQ(''); setSel(null); }}>{name}</button>)}
      </div>

      <div className="jb-main">
        <div className="dvd-col jb-col">
          {tab !== 'xmas' && <input className="dvd-search" type="search" placeholder="Пісня або виконавець" aria-label="Пошук пісні" value={q} onChange={(e) => setQ(e.target.value)} />}
          <div className="dvd-list jb-list" role="listbox" aria-label="Пісні">
            {rows.map((r) => (
              <button key={r.n} role="option" aria-selected={r.n === sel} className="dvd-item jb-item" onClick={() => setSel(r.n === sel ? null : r.n)}>
                <span className="t">{r.title}<small>{r.sub}</small></span><span className="jb-len">{length(r.sec)}</span>
              </button>
            ))}
            {!rows.length && <p className="p-3 text-sm font-bold">{q ? 'Нічого не знайдено. Спробуйте іншу назву' : 'Тут поки немає пісень'}</p>}
          </div>
        </div>
        <details className="dvd-card jb-queue">
          <summary><span className="dvd-h">Черга · {waiting}</span><span className="jb-next">{next ? `Далі: ${next.title}` : 'Порожня'}</span></summary>
          <ol className="dvd-queue-list">
            {state?.queue.map((s, i) => <li key={s.id}><span className="n">{i + 1}</span><span className="min-w-0 flex-1"><b className="block truncate">{s.title}</b><small>{s.artist} · {s.mine ? 'ваша' : s.by}</small></span></li>)}
            {!waiting && <li><span className="empty">Замовте пісню, і вона заграє для всіх</span></li>}
          </ol>
        </details>
      </div>

      <footer className="jb-order" aria-label="Замовлення">
        <div className="min-w-0 flex-1">
          {pick ? <><b className="jb-title">{pick.title}</b><span className="jb-sub">Грає {length(pick.sec)} для всієї зали{waiting ? ` · у черзі ${waiting}` : ' · одразу'}</span></>
            : <><b className="jb-title">Оберіть пісню</b><span className="jb-sub">Її почують усі в залі</span></>}
          {why && <span role="alert" className="jb-why">{why}</span>}
        </div>
        <button className="dvd-btn dvd-go jb-go" disabled={!pick || busy !== null || full || poor} onClick={() => pick && onOrder(pick.n)}>
          {busy !== null ? 'Оплата…' : <>Замовити<span className="jb-price">{SONG_PRICE} ₴</span></>}
        </button>
      </footer>

      {sound && <SoundSheet muted={muted} onMute={onMute} musicVol={musicVol} onMusicVol={onMusicVol} state={state} admin={admin} onClose={() => setSound(false)} />}
    </section>
  );
}

/** What the player hears, kept apart from what the admin changes for everybody. */
function SoundSheet({ muted, onMute, musicVol, onMusicVol, state, admin, onClose }: { muted: boolean; onMute: () => void; musicVol: number; onMusicVol: (v: number) => void; state: JukeboxState | null; admin?: HallSound; onClose: () => void }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [hallVol, setHallVol] = useState(state?.vol ?? 1), timer = useRef(0);
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onClose]);
  const act = (p: Promise<unknown>) => { setBusy(true); setErr(''); void p.catch(() => setErr('Не вдалося змінити. Спробуйте ще раз')).finally(() => setBusy(false)); };
  // The slider answers at once; the hall hears the last value a moment after the finger stops.
  const setHall = (v: number) => { setHallVol(v); clearTimeout(timer.current); timer.current = window.setTimeout(() => admin && void admin.onSet({ volume: Math.round(v * 100) }).catch(() => setErr('Гучність не змінено. Спробуйте ще раз')), 300); };
  const barOn = state?.barOn !== false, paid = state?.now?.src === 'paid';
  return (
    <div className="jb-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="jb-sound-h" className="dvd-card jb-sheet">
        <h3 id="jb-sound-h" className="jb-sheet-h">Звук</h3>
        <div className="jb-group">
          <h4 className="dvd-h">Лише для вас</h4>
          <p className="jb-note">Інші в барі чують музику як і раніше.</p>
          <button className="dvd-btn w-full" aria-pressed={muted} onClick={onMute}>{muted ? 'Увімкнути музику для себе' : 'Вимкнути музику для себе'}</button>
          <Volume tone="light" icon="speaker" label="Гучність для вас" value={musicVol} disabled={muted} onChange={onMusicVol} />
        </div>
        {admin && (
          <div className="jb-group jb-admin">
            <h4 className="dvd-h">Для всієї зали</h4>
            <p className="jb-note">Ви адміністратор: ці зміни чують усі в барі.</p>
            <button className="dvd-btn w-full" aria-pressed={!barOn} disabled={busy} onClick={() => act(admin.onSet({ playing: !barOn }))}>{busy ? 'Змінюю…' : barOn ? 'Вимкнути музику бару' : 'Увімкнути музику бару'}</button>
            <p className="jb-note">Замовлені пісні грають завжди.</p>
            <Volume tone="light" icon="megaphone" label="Гучність для всіх" value={hallVol} onChange={setHall} />
            <button className="dvd-btn w-full" disabled={busy || !barOn || !state?.now || paid} onClick={() => act(admin.onSkip())}>Наступна пісня бару</button>
            {paid && <p className="jb-note">Замовлену пісню не можна пропустити.</p>}
            {err && <p role="alert" className="dvd-notice">{err}</p>}
          </div>
        )}
        <button className="dvd-btn dvd-go w-full" onClick={onClose}>Готово</button>
      </section>
    </div>
  );
}
