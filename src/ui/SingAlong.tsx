import { useEffect, useMemo, useRef, useState } from 'react';
import { pitch, type Lyrics, type Preview } from './lyrics';
import { audioContext, level as mixLevel, pauseMusic } from './sound';
import { KaraokeQueue } from './KaraokeQueue';
import { SongRibbon } from './SongRibbon';
import { FADE_IN, LEAD, RIBBON_AFTER, drawCard } from './intro';
import { REWARDS } from '../game/content';
import { audioUrl, library, libraryLyrics, playlists, type LibPlaylist, type LibSong } from '../net/library';
import { GenreChips, ShelfNav, useShelves } from './Shelves';
import type { LineState } from '../game/queue';
import './dvd.css';

/** A song of the bar's own library: the whole file, with its own words. */
interface Pick { title: string; artist: string; lib: LibSong }
type Phase = 'pick' | 'loading' | 'sing' | 'outro';
interface Item { key: string | number; title: string; sub: string; go: () => void; art?: string }
/** The library's karaoke songs and the admin's playlists. Null while they load. */
export interface SingCatalog { songs: LibSong[]; lists: LibPlaylist[] }
const NO_SONGS: LibSong[] = [], NO_LISTS: LibPlaylist[] = [];

/** Sing along to a song of the bar's library: the file plays, its words run on the screen, and the microphone says how much you sing.
 *  The menu is a full-screen DVD disc menu: the shelves (playlists first, then decades), arrows choose, Enter plays. */
/** The last seconds of the preview fade out, and the outro screen stays this long before the karaoke closes. */
const FADE = 1.5, OUTRO = 4.5;

/** The song a player locked in while the microphone was not theirs yet. It lives outside the component so it survives closing the menu: the menu opens again when the turn comes. */
type Want = { kind: 'song'; pick: Pick };
let WANT: Want | null = null;

export function SingAlong({ stage, onWin, onHear, voice, onShare, onClose, onPhase, line: lineState, lineBusy, lineError, onLine, onDone, onLeave, intro, name, catalog: given }: {
  onPhase?: (singing: boolean) => void;
  /** Picking a song locks it in: with the microphone free it starts at once, otherwise the player takes a place in the line and it starts on their turn. */
  line: LineState | null; lineBusy: boolean; lineError: string; onLine: (move: 'join' | 'leave' | 'confirm' | 'decline' | 'done', song?: string) => void;
  /** The song is over: hand the microphone on. */ onDone: () => void;
  /** Leave the karaoke: hand the microphone on and close the menu. */ onLeave: () => void;
  /** The big-screen intro (see Engine.intro) and the name to show on its ribbon. */
  intro: (card: HTMLCanvasElement | null) => (() => void) | null; name: string;
  stage: (c: HTMLCanvasElement | null) => (() => void) | null; onWin: () => void; onHear: (level: number) => void; onClose: () => void;
  voice: { on: boolean; toggle: () => void }; onShare: (k: { title: string; artist: string; url: string; off: number; sec: number; lead?: number } | null) => void;
  /** The songs and playlists to show instead of asking the server (for the stories); null shows the loading state. */
  catalog?: SingCatalog | null;
}) {
  const [phase, setPhase] = useState<Phase>('pick'), [sel, setSel] = useState(0), [notice, setNotice] = useState('');
  const [fetched, setFetched] = useState<SingCatalog | null>(null), cat = given === undefined ? fetched : given;
  useEffect(() => {
    if (given !== undefined) return;
    let on = true;
    void Promise.all([library(), playlists()]).then(([l, lists]) => on && setFetched({ songs: l.filter((s) => s.for_karaoke), lists })).catch(() => on && setFetched({ songs: [], lists: [] }));
    return () => { on = false; };
  }, [given]);
  const sh = useShelves(cat?.songs ?? NO_SONGS, cat?.lists ?? NO_LISTS), query = sh.query;
  const [now, setNow] = useState<{ pick: Preview; lyrics: Lyrics | null } | null>(null);
  const [, setMic] = useState<'wait' | 'on' | 'off'>('wait'), [leaving, setLeaving] = useState(false);
  const [pct, setPct] = useState<number | null>(null), [offset, setOffset] = useState(0), [prevYou, setPrevYou] = useState<LineState['you']>('none'), [ribbon, setRibbon] = useState<{ name: string; title: string; artist: string; count: number } | null>(null);
  const ref = useRef<HTMLCanvasElement>(null), audioRef = useRef<HTMLAudioElement | null>(null), barRef = useRef<HTMLDivElement>(null), micRef = useRef<HTMLDivElement>(null), listRef = useRef<HTMLDivElement>(null);
  const you = lineState?.you ?? 'none', canSing = you === 'singing', micFree = !!lineState && !lineState.singer && !lineState.asking && !lineState.line.length;
  const myLine = lineState && you === 'line' ? lineState.line[lineState.place - 1] : null;
  const mySong = you === 'singing' ? lineState!.singer?.song : you === 'asking' ? lineState!.asking?.song : myLine?.song;
  const api = useRef({ stage, onWin, onHear, onShare, voice, onDone, intro, name, onClose }), shift = useRef(0), going = useRef(false);
  api.current = { stage, onWin, onHear, onShare, voice, onDone, intro, name, onClose }; shift.current = offset;
  useEffect(() => { onPhase?.(phase === 'sing' || phase === 'outro'); }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // Nudging the lyrics moves them on everybody's screen too.
  useEffect(() => { if (going.current && now) api.current.onShare({ title: now.pick.title, artist: now.pick.artist, url: now.pick.url, off: offset, sec: now.pick.seconds }); }, [offset, now]);

  // The microphone became yours (or the menu opened again on your turn): the locked-in song starts now.
  useEffect(() => { if (canSing && WANT) { const w = WANT; WANT = null; setNotice(''); void choose(w.pick); } }, [canSing]); // eslint-disable-line react-hooks/exhaustive-deps
  // A wish is only worth keeping while the player holds a place: stepping out of the line (or being passed over) drops it.
  useEffect(() => { if (prevYou !== 'none' && you === 'none' && !canSing) { WANT = null; setNotice(''); } setPrevYou(you); }, [you]); // eslint-disable-line react-hooks/exhaustive-deps
  // The outro runs by itself: it fades, then the karaoke closes.
  useEffect(() => {
    if (phase !== 'outro') return;
    const a = setTimeout(() => setLeaving(true), (OUTRO - 0.9) * 1000), b = setTimeout(() => api.current.onClose(), OUTRO * 1000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [phase]);
  useEffect(() => { if (you === 'none') WANT = null; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = async (p: Pick) => {
    setPhase('loading'); setPct(null);
    // Our own file: it plays from the start, and its words are timed to the whole song.
    const s = p.lib, lyrics = s.has_lyrics ? await libraryLyrics(s.id) : null;
    const pick: Preview = { title: s.title, artist: s.artist, url: audioUrl(s), art: '', seconds: s.duration };
    setNotice(''); setOffset(0); setNow({ pick, lyrics }); setPhase('sing');
  };

  // Anything that starts a song goes through this. One place per player: while you hold one, picking does nothing.
  const lock = (want: Want, label: string) => () => {
    if (canSing) { void choose(want.pick); return; }
    if (you !== 'none') return;
    WANT = want; setNotice(micFree ? 'Беру мікрофон…' : 'Ви в черзі. Коли дійде до вас, натисніть «Почати».');
    onLine('join', label);
  };
  // What the menu shows: the songs of the open shelf (or of the search), from the bar's library only.
  const items: Item[] = useMemo(() => sh.rows.map((s) => ({ key: s.id, title: s.title, sub: [s.artist, s.year, s.category].filter(Boolean).join(' · '), go: lock({ kind: 'song', pick: { title: s.title, artist: s.artist, lib: s } }, `${s.title} — ${s.artist}`) })),
    [sh.rows, you, canSing, micFree]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setSel(0); }, [sh.shelf?.key, sh.genre, query]);
  useEffect(() => { listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [sel, items]);

  // The remote control: arrows move, Enter plays, left/right change the disc, Esc leaves.
  useEffect(() => {
    if (phase !== 'pick') return;
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.tagName === 'INPUT';
      if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
      else if (e.key === 'Enter') { e.preventDefault(); items[sel]?.go(); }
      else if (!typing && sh.all.length && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const at = sh.all.findIndex((x) => x.key === sh.shelf?.key); sh.pickShelf(sh.all[(at + (e.key === 'ArrowRight' ? 1 : sh.all.length - 1)) % sh.all.length].key); }
      else if (e.key === 'Escape') onClose();
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [phase, items, sel, sh, onClose]);

  useEffect(() => {
    if (phase !== 'sing' || !now) return;
    const { pick, lyrics } = now, el = ref.current!, c = el.getContext('2d')!, paint = api.current.stage(el);
    const audio = new Audio(pick.url); audio.crossOrigin = 'anonymous'; audioRef.current = audio;
    pauseMusic(true);
    // Other players hear the singer through the proximity voice chat, so it goes on while the song plays.
    const lent = !api.current.voice.on; if (lent) api.current.voice.toggle();
    // The intro, like a TV show: the camera comes close, the big screen shows the singer with a ribbon with their name and the song, and a count of three
    // runs before the first note. Everybody in the hall is told at once and counts down with us.
    const t0 = performance.now(), card = document.createElement('canvas'), who = api.current.name; card.width = 768; card.height = 432;
    const cx = card.getContext('2d')!, paintCard = api.current.intro(card);
    let began = false, shownCount = LEAD + 1;
    going.current = true; api.current.onShare({ title: pick.title, artist: pick.artist, url: pick.url, off: shift.current, sec: pick.seconds, lead: LEAD });
    setRibbon({ name: who, title: pick.title, artist: pick.artist, count: LEAD });
    audio.volume = 0;
    const startTimer = setTimeout(() => { began = true; void audio.play().catch(() => undefined); }, LEAD * 1000);
    const endTimer = setTimeout(() => { api.current.intro(null); setRibbon(null); }, (LEAD + RIBBON_AFTER) * 1000);
    let raf = 0, stopped = false, lastDraw = 0, lastHear = 0, active = 0, voiced = 0, level = 0, hz = 0, stream: MediaStream | null = null, actx: AudioContext | null = null;
    const buf = new Float32Array(2048);
    let an: AnalyserNode | null = null;
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        actx = audioContext(); an = actx.createAnalyser(); an.fftSize = 2048; actx.createMediaStreamSource(stream).connect(an); setMic('on');
      } catch { setMic('off'); }
    })();
    const lines = lyrics?.lines ?? [];
    const finish = () => {
      stopped = true; const score = an ? Math.round((voiced / Math.max(1, active)) * 100) : 0;
      setPct(an ? score : 0); if (an && score >= 40) api.current.onWin(); setLeaving(false); setPhase('outro'); api.current.onDone();
    };
    audio.addEventListener('ended', finish);
    let lastPitch = 0;
    const loop = (ms: number) => {
      if (stopped) return;
      // The lyric clock is the audio's own clock: it stops when the sound stops (buffering, pause), so the words never run ahead of the song.
      // The first seconds fade in and the last seconds fade out, the sound and the picture on the big screen together.
      const rest = (audio.duration || 30) - audio.currentTime, fade = began && Number.isFinite(rest) ? Math.max(0, Math.min(1, rest / FADE, audio.currentTime / FADE_IN)) : 0;
      const mixed = mixLevel('karaoke'); audio.volume = fade * mixed; audio.muted = mixed <= 0.001;
      const t = audio.currentTime + shift.current, age = (performance.now() - t0) / 1000, left = Math.max(0, LEAD - age);
      if (age < LEAD + RIBBON_AFTER) {
        const n = Math.ceil(left); if (n !== shownCount) { shownCount = n; setRibbon((r) => r && { ...r, count: n }); }
        drawCard(cx, { name: who, title: pick.title, artist: pick.artist, age, left }); paintCard?.();
      }
      let i = -1; for (let k = 0; k < lines.length; k++) if (lines[k].t <= t) i = k; else break;
      const live = i >= 0 && (lines[i + 1]?.t ?? Infinity) - lines[i].t < 9 && t - lines[i].t < 9;
      // The words fill with colour as they are sung: from the line's own time to the next line's, never slower than the text takes to say.
      const cur = lines[i], span = cur ? Math.min((lines[i + 1]?.t ?? cur.t + 4) - cur.t - 0.15, Math.max(1.2, cur.text.length * 0.075)) : 1;
      const sweep = cur && live ? Math.max(0, Math.min(1, (t - cur.t) / Math.max(0.5, span))) : 0;
      if (barRef.current) barRef.current.style.width = `${Math.min(100, (audio.currentTime / Math.max(1, audio.duration || 30)) * 100)}%`;
      if (an && ms - lastPitch > 50) {
        lastPitch = ms; an.getFloatTimeDomainData(buf);
        let sum = 0; for (let k = 0; k < buf.length; k++) sum += buf[k] * buf[k];
        const rms = Math.sqrt(sum / buf.length); level += (Math.min(1, rms * 9) - level) * 0.5;
        const p = rms > 0.012 ? pitch(buf, actx!.sampleRate) : { hz: 0, clarity: 0 }; hz = p.clarity > 0.5 ? p.hz : 0;
        if (began && (live || !lines.length)) { active++; if (hz) voiced++; }
        if (ms - lastHear > 900) { lastHear = ms; api.current.onHear(hz ? level : 0); }
        if (micRef.current) micRef.current.style.width = `${Math.round(level * 100)}%`;
      }
      // The small canvas is what the big screen in the bar shows; it is drawn here even though the singer reads the full-screen words.
      if (ms - lastDraw > 33) {
        lastDraw = ms;
        const g = c.createLinearGradient(0, 0, 0, 432); g.addColorStop(0, '#1d4fc4'); g.addColorStop(1, '#0a1a4a'); c.fillStyle = g; c.fillRect(0, 0, 768, 432);
        c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '800 22px Nunito, sans-serif'; c.fillStyle = '#bcd6ff'; c.fillText(`${pick.title} · ${pick.artist}`.slice(0, 54), 32, 32);
        c.textAlign = 'center';
        const row = (k: number, y: number, size: number, color: string, fill = 0) => {
          const text = lines[k]?.text; if (!text) return;
          do c.font = `900 ${size}px Nunito, sans-serif`; while (c.measureText(text).width > 700 && (size -= 2) > 16);
          c.fillStyle = color; c.fillText(text, 384, y);
          if (fill > 0) { const w = c.measureText(text).width; c.save(); c.beginPath(); c.rect(384 - w / 2, y - size, w * fill, size * 2); c.clip(); c.fillStyle = '#ffd66b'; c.fillText(text, 384, y); c.restore(); }
        };
        if (lines.length) { row(i - 1, 120, 28, 'rgba(255,255,255,0.35)'); row(i, 190, 46, '#ffffff', sweep); row(i + 1, 262, 32, 'rgba(255,255,255,0.7)'); row(i + 2, 316, 26, 'rgba(255,255,255,0.35)'); if (i < 0) { c.font = '900 46px Nunito, sans-serif'; c.fillStyle = '#ffd66b'; c.fillText('♪ ♪ ♪', 384, 190); } }
        else { c.font = '800 30px Nunito, sans-serif'; c.fillStyle = '#fff'; c.fillText('Тексту немає: співайте, як чуєте!', 384, 200); }
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(32, 396, 704, 8); c.fillStyle = '#5aa0ff'; c.fillRect(32, 396, 704 * Math.min(1, audio.currentTime / Math.max(1, audio.duration || 30)), 8);
        if (fade < 1) { c.fillStyle = `rgba(5, 12, 36, ${1 - fade})`; c.fillRect(0, 0, 768, 432); }
        paint?.();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      stopped = true; clearTimeout(startTimer); clearTimeout(endTimer); api.current.intro(null); setRibbon(null); cancelAnimationFrame(raf); audio.pause(); audio.removeEventListener('ended', finish); audioRef.current = null; stream?.getTracks().forEach((t) => t.stop());
      pauseMusic(false); api.current.stage(null); api.current.onHear(0); going.current = false; api.current.onShare(null);
      if (lent && api.current.voice.on) api.current.voice.toggle();
    };
  }, [phase, now]);

  if (phase === 'loading') return <div className="dvd-stage" role="status"><div className="dvd-disc animate-spin" style={{ width: 90, height: 90 }} /><p className="mt-4 text-xl font-black">Шукаю пісню і слова…</p></div>;

  // The song is over: the sound has faded, a thank-you screen stays a few seconds, then it fades too and the karaoke closes.
  if (phase === 'outro') {
    const won = (pct ?? 0) >= 40;
    return (
      <section className={`dvd-outro ${leaving ? 'leaving' : ''}`} role="status" aria-live="polite">
        <p className="o-tag">🎤 {name}</p>
        <h2 className="o-title">{won ? 'Браво!' : 'Дякуємо!'}</h2>
        <p className="o-song">{now?.pick.title} · {now?.pick.artist}</p>
        <p className="o-score">{pct ?? 0}%<small>часу ви співали</small></p>
        <p className="o-reward">{won ? `+${REWARDS.karaoke} ₴ і оплески залу` : 'Заспівайте ще: потрібно хоча б 40%'}</p>
      </section>
    );
  }

  // Singing: the words are on the big screen behind the stage, so the menu shrinks to one small bar with the way out.
  if (phase === 'sing' && now) {
    return (
      <>
        <canvas ref={ref} width={768} height={432} style={{ display: 'none' }} />
        {ribbon && <SongRibbon {...ribbon} />}
        <section className="dvd-live-bar" aria-label="Ви співаєте">
          <p className="dvd-now"><span aria-hidden>🎤</span><b className="truncate">{now.pick.title}</b><span className="truncate opacity-70">· {now.pick.artist}</span></p>
          <div className="dvd-bar"><i ref={barRef} /></div>
          <div className="dvd-bar mic mt-1" style={{ height: 6 }} aria-label="Рівень мікрофона"><i ref={micRef} /></div>
          <div className="dvd-actions">
            <button className="dvd-btn dvd-go flex-1" onClick={onLeave}>✕ Покинути караоке</button>
          </div>
        </section>
      </>
    );
  }

  const cur = items[sel];
  return (
    <>
      <div className="dvd-main sing-main">
        <ShelfNav shelves={sh.all} current={sh.shelf?.key} searching={!!query.trim()} onPick={sh.pickShelf} />
        <div className="dvd-col">
          {cat && cat.songs.length > 0 && <input className="dvd-search mb-2" type="search" placeholder="Пісня, виконавець, рік або жанр" aria-label="Пошук пісні" value={query} onChange={(e) => sh.setQuery(e.target.value)} />}
          {!query.trim() && <div className="mb-2"><GenreChips genres={sh.genres} genre={sh.genre} onPick={sh.setGenre} /></div>}
          <div className="dvd-list" role="listbox" aria-label={query.trim() ? 'Знайдені пісні' : sh.shelf ? `Пісні: ${sh.shelf.name}` : 'Пісні'} aria-busy={!cat} ref={listRef}>
            {notice && <p className="dvd-notice" role="status">{notice}</p>}
            {!cat ? <p className="p-3 text-sm font-bold" role="status">Завантажую пісні…</p>
              : !items.length && <p className="p-3 text-sm font-bold">{query.trim() ? 'Нічого не знайдено. Спробуйте іншу назву' : 'Пісень для караоке ще немає'}</p>}
            {items.map((it, k) => (
              <button key={it.key} role="option" aria-selected={k === sel} className="dvd-item" onClick={() => (k === sel ? it.go() : setSel(k))} onDoubleClick={it.go}>
                <span className="num">{String(k + 1).padStart(2, '0')}</span><span className="t">{it.title}<small>{it.sub}</small></span>
              </button>
            ))}
          </div>
        </div>
        <div className="dvd-side">
          <KaraokeQueue line={lineState} busy={lineBusy} error={lineError} onMove={(m) => onLine(m)} />
          <div className="dvd-card">
            <div className="dvd-art">{cur?.art ? <img src={cur.art.replace('100x100', '300x300')} alt="" /> : '🎤'}</div>
            <div className="min-w-0 flex-1">
              {pct !== null && <p className="mb-1 text-sm font-black text-leaf">{pct >= 40 ? `Чудово! Ви співали ${pct}% часу.` : `Ви співали ${pct}% часу. Потрібно хоча б 40%.`}</p>}
              <p className="truncate text-lg font-black">{cur?.title ?? 'Оберіть пісню'}</p>
              <p className="truncate text-sm opacity-75">{cur?.sub}</p>
              {you === 'none' || you === 'singing'
                ? <button className="dvd-btn dvd-go mt-2" disabled={!cur || lineBusy} onClick={() => cur?.go()}>{canSing ? '▶ Грати' : micFree ? '▶ Співати' : '▶ Стати в чергу'}</button>
                : <p className="dvd-fine mt-2">{you === 'line' ? 'У вас уже є пісня в черзі' : 'Натисніть «Почати» вище'}{mySong ? `: ${mySong}` : ''}</p>}
            </div>
          </div>
        </div>
      </div>
      <p className="dvd-foot"><span><b>↑ ↓</b> вибір</span><span><b>Enter</b> грати</span><span><b>← →</b> диск</span><span><b>Esc</b> вийти</span><span>Пісні з бібліотеки бару</span></p>
    </>
  );
}
