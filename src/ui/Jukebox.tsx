import { useEffect, useMemo, useRef, useState } from 'react';
import { library, orderNumber, playlists, type LibPlaylist, type LibSong } from '../net/library';
import { post } from '../net/api';
import { MAX_PLAY, SONG_LIMIT, SONG_PRICE, type JukeboxState } from '../game/queue';
import type { Heard } from './hitplayer';
import { GenreChips, ShelfNav, useShelves } from './Shelves';
import { Volume } from './Volume';
import './dvd.css';
import './jukebox.css';
import './volume.css';

const length = (s: number) => (s < 60 ? `${s} с` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);
interface Row { n: number; title: string; sub: string; sec: number }
/** What the machine has to offer: the library's songs for the machine and the admin's playlists. Null while it loads. */
export interface Catalog { songs: LibSong[]; lists: LibPlaylist[] }
const EMPTY: LibSong[] = [], NO_LISTS: LibPlaylist[] = [];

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
export function Jukebox({ state, heard, wallet, muted, busy, error, onOrder, onMute, onClose, musicVol, onMusicVol, admin, startSound = false, catalog: given }: {
  state: JukeboxState | null; heard: Heard | null; wallet: number; muted: boolean;
  /** The number of the song being paid for right now. */
  busy: number | null; error: string; onOrder: (hit: number) => void; onMute: () => void; onClose: () => void;
  /** The player's own music volume (their sound mixer), 0 to 1. */
  musicVol: number; onMusicVol: (v: number) => void;
  /** Only for admins: the hall's switches. */
  admin?: HallSound;
  /** Opens with the sound settings shown (for the stories). */
  startSound?: boolean;
  /** The songs and playlists to show instead of asking the server (for the stories); null shows the loading state. */
  catalog?: Catalog | null;
}) {
  const [sel, setSel] = useState<number | null>(null), [sound, setSound] = useState(startSound);
  const [fetched, setFetched] = useState<Catalog | null>(null), cat = given === undefined ? fetched : given;
  useEffect(() => {
    if (given !== undefined) return;
    let on = true;
    void Promise.all([library(), playlists()]).then(([l, lists]) => on && setFetched({ songs: l.filter((s) => s.for_jukebox), lists })).catch(() => on && setFetched({ songs: [], lists: [] }));
    return () => { on = false; };
  }, [given]);
  const sh = useShelves(cat?.songs ?? EMPTY, cat?.lists ?? NO_LISTS), q = sh.query;
  const rows = useMemo<Row[]>(() => sh.rows.map((s) => ({ n: orderNumber(s), title: s.title, sub: [s.artist, s.year, s.category].filter(Boolean).join(' · '), sec: Math.max(10, Math.min(MAX_PLAY, Math.round(s.duration) || 30)) })), [sh.rows]);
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
        <div className="dvd-art jb-art" aria-hidden>{heard?.found?.art ? <img src={heard.found.art} alt="" /> : '♪'}</div>
        <div className="min-w-0 flex-1">
          <b className="jb-title">{now ? now.title : 'Тиша'}</b>
          <span className="jb-sub">{nowLine}</span>
        </div>
        <button className="dvd-btn jb-sound" aria-haspopup="dialog" aria-expanded={sound} onClick={() => setSound(true)}>{muted ? 'Звук вимкнено' : 'Звук'}</button>
      </div>

      <div className="jb-main">
        <ShelfNav shelves={sh.all} current={sh.shelf?.key} searching={!!q.trim()} onPick={(k) => { sh.pickShelf(k); setSel(null); }} />
        <div className="dvd-col jb-col">
          {cat && cat.songs.length > 0 && <input className="dvd-search" type="search" placeholder="Пісня, виконавець, рік або жанр" aria-label="Пошук пісні" value={q} onChange={(e) => sh.setQuery(e.target.value)} />}
          {!q.trim() && <GenreChips genres={sh.genres} genre={sh.genre} onPick={(g) => { sh.setGenre(g); setSel(null); }} />}
          <div className="dvd-list jb-list" role="listbox" aria-label={q.trim() ? 'Знайдені пісні' : sh.shelf ? `Пісні: ${sh.shelf.name}` : 'Пісні'} aria-busy={!cat}>
            {rows.map((r) => (
              <button key={r.n} role="option" aria-selected={r.n === sel} className="dvd-item jb-item" onClick={() => setSel(r.n === sel ? null : r.n)}>
                <span className="t">{r.title}<small>{r.sub}</small></span><span className="jb-len">{length(r.sec)}</span>
              </button>
            ))}
            {!cat ? <p className="p-3 text-sm font-bold" role="status">Завантажую пісні…</p>
              : !rows.length && <p className="p-3 text-sm font-bold">{q.trim() ? 'Нічого не знайдено. Спробуйте іншу назву' : 'В автоматі поки немає пісень'}</p>}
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
