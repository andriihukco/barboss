import { useEffect, useMemo, useRef, useState } from 'react';
import { HITS, WORLD } from '../game/hits';
import { SONGS, type Song } from '../game/songs';
import { chartNow, findLyrics, pitch, previewById, searchSongs, type Charted, type Lyrics, type Preview, type Region } from './lyrics';
import { pauseMusic } from './sound';
import './dvd.css';

interface Pick { title: string; artist: string; apple?: number; chart?: number; found?: Preview; region?: Region }
type Phase = 'pick' | 'loading' | 'sing';
type Tab = 'ua' | 'world' | 'top' | 'rhythm';
interface Item { key: string | number; title: string; sub: string; go: () => void; art?: string }

/** Sing along to any song: its real 30-second preview plays, the real lyrics run on the screen, and the microphone says how much you sing.
 *  The menu is a full-screen DVD disc menu: arrows choose, Enter plays. */
const TABS: [Tab, string][] = [['ua', '🇺🇦 Хіти України'], ['world', '🌍 Світові хіти'], ['top', '📈 Топ зараз'], ['rhythm', '🥁 Ритм']];
const speed = (s: Song) => (s.beat < 0.37 ? 'швидка' : s.beat < 0.42 ? 'середня' : 'повільна');
const round1 = (n: number) => Math.round(n * 10) / 10;

export function SingAlong({ stage, onWin, onHear, voice, onShare, onRhythm, onClose, onPhase, canSing = true, micFree = false, onNeedTurn }: {
  onPhase?: (singing: boolean) => void;
  /** False while the microphone is not yours: the menu still works, and picking a song takes a place in the line first. */
  canSing?: boolean; micFree?: boolean; onNeedTurn?: () => void;
  stage: (c: HTMLCanvasElement | null) => (() => void) | null; onWin: () => void; onHear: (level: number) => void; onRhythm: (s: Song) => void; onClose: () => void;
  voice: { on: boolean; toggle: () => void }; onShare: (k: { title: string; artist: string; url: string; off: number; sec: number } | null) => void;
}) {
  const [phase, setPhase] = useState<Phase>('pick'), [tab, setTab] = useState<Tab>('ua'), [sel, setSel] = useState(0), [notice, setNotice] = useState(''), [chart, setChart] = useState<Charted[] | null>(null);
  const [query, setQuery] = useState(''), [found, setFound] = useState<Preview[]>([]), [busy, setBusy] = useState(false);
  const [now, setNow] = useState<{ pick: Preview; lyrics: Lyrics | null } | null>(null);
  const [mic, setMic] = useState<'wait' | 'on' | 'off'>('wait');
  const [pct, setPct] = useState<number | null>(null), [offset, setOffset] = useState(0), [line, setLine] = useState({ i: -1, live: false }), [syncOpen, setSyncOpen] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null), audioRef = useRef<HTMLAudioElement | null>(null), barRef = useRef<HTMLDivElement>(null), micRef = useRef<HTMLDivElement>(null), listRef = useRef<HTMLDivElement>(null), lyrRef = useRef<HTMLDivElement>(null), pending = useRef<(() => void) | null>(null), can = useRef(canSing);
  can.current = canSing;
  const api = useRef({ stage, onWin, onHear, onShare, voice }), shift = useRef(0), going = useRef(false);
  api.current = { stage, onWin, onHear, onShare, voice }; shift.current = offset;
  useEffect(() => { onPhase?.(phase === 'sing'); }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // Nudging the lyrics moves them on everybody's screen too.
  useEffect(() => { if (going.current && now) api.current.onShare({ title: now.pick.title, artist: now.pick.artist, url: now.pick.url, off: offset, sec: now.pick.seconds }); }, [offset, now]);

  const region: Region = tab === 'ua' ? 'ua' : 'world';
  const searchable = tab === 'ua' || tab === 'world';
  // The live chart is fetched once, the first time its tab opens.
  useEffect(() => { if (tab === 'top' && chart === null) void chartNow().then(setChart); }, [tab, chart]);
  // The microphone became yours: the song picked while waiting starts now.
  useEffect(() => { if (canSing && pending.current) { const go = pending.current; pending.current = null; setNotice(''); go(); } }, [canSing]);
  useEffect(() => {
    if (query.trim().length < 2 || !searchable) { setFound([]); return; }
    const t = setTimeout(() => { setBusy(true); void searchSongs(query, region).then((r) => { setFound(r); setBusy(false); }); }, 400);
    return () => clearTimeout(t);
  }, [query, region, tab, searchable]);

  const choose = async (p: Pick) => {
    setPhase('loading'); setPct(null); setSyncOpen(false);
    const q = `${p.title} ${p.artist}`, order: Region[] = p.region === 'world' ? ['world', 'ua'] : ['ua', 'world'];
    const pre = p.found ?? (p.chart ? await previewById(p.chart, 'us') : p.apple ? await previewById(p.apple) : null) ?? (await searchSongs(q, order[0]))[0] ?? (await searchSongs(q, order[1]))[0] ?? null;
    if (!pre) { setPhase('pick'); setBusy(false); setNotice('Не вдалося знайти фрагмент цієї пісні. Оберіть іншу.'); return; }
    setNotice('');
    const lyrics = await findLyrics(pre.title, pre.artist, pre.seconds);
    // Where the 30 seconds sit in the song is not known: guess a place near the first chorus; the singer syncs it by tapping the line they hear.
    setOffset(lyrics ? Math.round(Math.max(0, (lyrics.duration || pre.seconds) * 0.3)) : 0);
    setLine({ i: -1, live: false });
    setNow({ pick: pre, lyrics }); setPhase('sing');
  };

  // What the menu shows: search results, the Ukrainian hits, the world's artists to search, or the rhythm songs.
  const searching = query.trim().length >= 2 && searchable;
  // Anything that starts a song goes through this: with the microphone not yet yours it takes a place in the line and starts when the turn comes.
  const turnFirst = (go: () => void) => () => {
    if (can.current) { go(); return; }
    pending.current = go; setNotice('Беру мікрофон… Пісня почнеться, щойно підійде ваша черга.'); onNeedTurn?.();
  };
  const items: Item[] = useMemo(() => {
    const song = (title: string, artist: string, extra: Partial<Pick>) => turnFirst(() => void choose({ title, artist, region, ...extra }));
    if (tab === 'rhythm') return SONGS.map((s) => ({ key: s.id, title: s.title, sub: `Ритм · ${speed(s)}`, go: turnFirst(() => onRhythm(s)) }));
    if (searching) return found.map((p, i) => ({ key: i, title: p.title, sub: p.artist, art: p.art, go: song(p.title, p.artist, { found: p }) }));
    if (tab === 'top') return (chart ?? []).map((c) => ({ key: c.id, title: c.title, sub: c.artist, art: c.art, go: song(c.title, c.artist, { chart: c.id }) }));
    if (tab === 'ua') return HITS.map((h) => ({ key: h.n, title: h.title, sub: `${h.artist} · ${h.year}`, go: song(h.title, h.artist, { apple: h.apple || undefined }) }));
    return WORLD.map((w) => ({ key: `${w.artist}-${w.title}`, title: w.title, sub: `${w.artist} · ${w.year}`, go: song(w.title, w.artist, {}) }));
  }, [tab, searching, found, chart, region]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setSel(0); }, [tab, query]);
  useEffect(() => { listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [sel, items]);

  // The remote control: arrows move, Enter plays, left/right change the disc, Esc leaves.
  useEffect(() => {
    if (phase !== 'pick') return;
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.tagName === 'INPUT';
      if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
      else if (e.key === 'Enter') { e.preventDefault(); items[sel]?.go(); }
      else if (!typing && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const at = TABS.findIndex(([t]) => t === tab); setTab(TABS[(at + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0]); }
      else if (e.key === 'Escape') onClose();
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [phase, items, sel, tab, onClose]);

  useEffect(() => {
    if (phase !== 'sing' || !now) return;
    const { pick, lyrics } = now, el = ref.current!, c = el.getContext('2d')!, paint = api.current.stage(el);
    const audio = new Audio(pick.url); audio.crossOrigin = 'anonymous'; audioRef.current = audio;
    pauseMusic(true);
    // Other players hear the singer through the proximity voice chat, so it goes on while the song plays.
    const lent = !api.current.voice.on; if (lent) api.current.voice.toggle();
    audio.addEventListener('playing', () => { going.current = true; api.current.onShare({ title: pick.title, artist: pick.artist, url: pick.url, off: shift.current, sec: pick.seconds }); }, { once: true });
    let raf = 0, stopped = false, lastDraw = 0, lastHear = 0, active = 0, voiced = 0, level = 0, hz = 0, stream: MediaStream | null = null, actx: AudioContext | null = null, shown = { i: -2, live: false };
    const buf = new Float32Array(2048);
    let an: AnalyserNode | null = null;
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        actx = new AudioContext(); an = actx.createAnalyser(); an.fftSize = 2048; actx.createMediaStreamSource(stream).connect(an); setMic('on');
      } catch { setMic('off'); }
    })();
    void audio.play().catch(() => undefined);
    const lines = lyrics?.lines ?? [];
    const finish = () => {
      stopped = true; const score = an ? Math.round((voiced / Math.max(1, active)) * 100) : 0;
      setPct(an ? score : 0); if (an && score >= 40) api.current.onWin(); setPhase('pick');
    };
    audio.addEventListener('ended', finish);
    let lastPitch = 0;
    const loop = (ms: number) => {
      if (stopped) return;
      // The lyric clock is the audio's own clock: it stops when the sound stops (buffering, pause), so the words never run ahead of the song.
      const t = audio.currentTime + shift.current;
      let i = -1; for (let k = 0; k < lines.length; k++) if (lines[k].t <= t) i = k; else break;
      const live = i >= 0 && (lines[i + 1]?.t ?? Infinity) - lines[i].t < 9 && t - lines[i].t < 9;
      if (i !== shown.i || live !== shown.live) { shown = { i, live }; setLine({ i, live }); }
      // The words fill with colour as they are sung: from the line's own time to the next line's, never slower than the text takes to say.
      if (lyrRef.current) {
        const row = lines[i], span = row ? Math.min((lines[i + 1]?.t ?? row.t + 4) - row.t - 0.15, Math.max(1.2, row.text.length * 0.075)) : 1;
        lyrRef.current.style.setProperty('--p', String(row && live ? Math.max(0, Math.min(1, (t - row.t) / Math.max(0.5, span))) : 0));
      }
      if (barRef.current) barRef.current.style.width = `${Math.min(100, (audio.currentTime / Math.max(1, audio.duration || 30)) * 100)}%`;
      if (an && ms - lastPitch > 50) {
        lastPitch = ms; an.getFloatTimeDomainData(buf);
        let sum = 0; for (let k = 0; k < buf.length; k++) sum += buf[k] * buf[k];
        const rms = Math.sqrt(sum / buf.length); level += (Math.min(1, rms * 9) - level) * 0.5;
        const p = rms > 0.012 ? pitch(buf, actx!.sampleRate) : { hz: 0, clarity: 0 }; hz = p.clarity > 0.5 ? p.hz : 0;
        if (live || !lines.length) { active++; if (hz) voiced++; }
        if (ms - lastHear > 900) { lastHear = ms; api.current.onHear(hz ? level : 0); }
        if (micRef.current) micRef.current.style.width = `${Math.round(level * 100)}%`;
      }
      // The small canvas is what the big screen in the bar shows; it is drawn here even though the singer reads the full-screen words.
      if (ms - lastDraw > 33) {
        lastDraw = ms;
        const g = c.createLinearGradient(0, 0, 0, 432); g.addColorStop(0, '#3b1a44'); g.addColorStop(1, '#14233d'); c.fillStyle = g; c.fillRect(0, 0, 768, 432);
        c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '800 22px Nunito, sans-serif'; c.fillStyle = '#e9c98a'; c.fillText(`${pick.title} · ${pick.artist}`.slice(0, 54), 32, 32);
        c.textAlign = 'center';
        const row = (k: number, y: number, size: number, color: string) => {
          const text = lines[k]?.text; if (!text) return;
          do c.font = `900 ${size}px Nunito, sans-serif`; while (c.measureText(text).width > 700 && (size -= 2) > 16);
          c.fillStyle = color; c.fillText(text, 384, y);
        };
        if (lines.length) { row(i - 1, 120, 28, 'rgba(255,255,255,0.35)'); row(i, 190, 46, live ? '#ffd36b' : '#f7a8b8'); row(i + 1, 262, 32, 'rgba(255,255,255,0.7)'); row(i + 2, 316, 26, 'rgba(255,255,255,0.35)'); }
        else { c.font = '800 30px Nunito, sans-serif'; c.fillStyle = '#fff'; c.fillText('Тексту немає: співайте, як чуєте!', 384, 200); }
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(32, 396, 704, 8); c.fillStyle = '#e0274f'; c.fillRect(32, 396, 704 * Math.min(1, audio.currentTime / Math.max(1, audio.duration || 30)), 8);
        paint?.();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      stopped = true; cancelAnimationFrame(raf); audio.pause(); audio.removeEventListener('ended', finish); audioRef.current = null; stream?.getTracks().forEach((t) => t.stop()); void actx?.close();
      pauseMusic(false); api.current.stage(null); api.current.onHear(0); going.current = false; api.current.onShare(null);
      if (lent && api.current.voice.on) api.current.voice.toggle();
    };
  }, [phase, now]);

  if (phase === 'loading') return <div className="dvd-stage" role="status"><div className="dvd-disc animate-spin" style={{ width: 90, height: 90 }} /><p className="mt-4 text-xl font-black">Шукаю пісню і слова…</p></div>;

  if (phase === 'sing' && now) {
    const lines = now.lyrics?.lines ?? [];
    // Tap the line you hear right now: the words then sit exactly on the song.
    const syncTo = (k: number) => { const a = audioRef.current; if (a) setOffset(round1(lines[k].t - a.currentTime)); setSyncOpen(false); };
    return (
      <>
        <canvas ref={ref} width={768} height={432} className="hidden" />
        <div className="dvd-stage">
          <p className="mb-2 text-center text-lg font-black text-gold">{now.pick.title} <span className="opacity-70">· {now.pick.artist}</span></p>
          {line.i < 0 && lines.length > 0 && <p className="dvd-intro" aria-hidden>♪ ♪ ♪ Готуйтесь</p>}
          {lines.length ? (
            <div className="dvd-lyrics" aria-live="off" ref={lyrRef}>
              <div className="dvd-lyrics-col" style={{ transform: `translateY(calc(var(--lh) * ${-Math.max(0, line.i)}))` }}>
                {lines.map((l, k) => { const d = k - line.i; return <div key={k} className="dvd-line" data-d={d === 0 ? '0' : Math.abs(d) === 1 ? '1' : '2'} data-live={d === 0 && line.live} data-far={Math.abs(d) > 2}>{l.text}</div>; })}
              </div>
            </div>
          ) : <p className="text-2xl font-black">Тексту немає: співайте, як чуєте!</p>}
          <div className="mt-4 w-full max-w-[1100px]"><div className="dvd-bar"><i ref={barRef} /></div></div>
          <div className="dvd-bar mic mt-2 w-full max-w-[1100px]" style={{ height: 6 }} aria-label="Рівень мікрофона"><i ref={micRef} /></div>
          <p className="mt-2 text-center text-sm font-bold opacity-80">
            {now.lyrics ? `Слова: ${now.lyrics.source}${now.lyrics.synced ? '' : ' (без точного часу)'}.` : 'Слів цієї пісні знайти не вдалося.'}
            {mic === 'off' && ' Мікрофон недоступний: бали не рахуються.'} Краще в навушниках.
          </p>
        </div>
        {lines.length > 0 && <div className="dvd-sync" role="group" aria-label="Синхронізація слів">
          <button className="dvd-btn" aria-pressed={syncOpen} onClick={() => setSyncOpen((o) => !o)}>Слова не збігаються?</button>
          {[-1, -0.5, 0.5, 1].map((d) => <button key={d} className="dvd-btn" onClick={() => setOffset((o) => Math.max(-30, round1(o + d)))}>{d > 0 ? `+${d}` : d} с</button>)}
        </div>}
        {syncOpen && <div className="dvd-sync"><div className="dvd-picker" role="list" aria-label="Оберіть рядок, який зараз співають"><p className="px-3 py-1 text-xs font-black">Торкніться рядка, який співають просто зараз</p>{lines.map((l, k) => <button key={k} onClick={() => syncTo(k)}>{l.text}</button>)}</div></div>}
        <div className="dvd-sync" style={{ paddingBottom: 'max(14px, env(safe-area-inset-bottom))' }}>
          <button className="dvd-btn" aria-pressed={voice.on} onClick={voice.toggle}>{voice.on ? 'Вас чують гравці' : 'Дати чути гравцям'}</button>
          <button className="dvd-btn" onClick={() => { setPhase('pick'); setNow(null); }}>■ Закінчити</button>
        </div>
      </>
    );
  }

  const cur = items[sel];
  return (
    <>
      <div className="dvd-tabs" role="tablist" aria-label="Звідки музика">
        {TABS.map(([t, name]) => <button key={t} role="tab" aria-selected={tab === t} className="dvd-btn" onClick={() => { setTab(t); setQuery(''); }}>{name}</button>)}
      </div>
      <div className="dvd-main">
        <div className="dvd-col">
          {searchable && <input className="dvd-search mb-3" placeholder={region === 'ua' ? 'Пісня або виконавець' : 'Song or artist'} aria-label="Пошук пісні" value={query} onChange={(e) => setQuery(e.target.value)} />}
          <div className="dvd-list" role="listbox" aria-label="Пісні" ref={listRef}>
            {notice && <p className="dvd-notice" role="status">{notice}</p>}
            {(busy || (tab === 'top' && chart === null)) && <p className="p-3 text-sm font-bold">Шукаю…</p>}
            {tab === 'top' && chart?.length === 0 && <p className="p-3 text-sm font-bold">Чарт зараз недоступний. Спробуйте хіти на сусідніх вкладках.</p>}
            {searching && !busy && !found.length && <p className="p-3 text-sm font-bold">Нічого не знайдено</p>}
            {items.map((it, k) => (
              <button key={it.key} role="option" aria-selected={k === sel} className="dvd-item" onClick={() => (k === sel ? it.go() : setSel(k))} onDoubleClick={it.go}>
                <span className="num">{String(k + 1).padStart(2, '0')}</span><span className="t">{it.title}<small>{it.sub}</small></span>
              </button>
            ))}
          </div>
        </div>
        <div className="dvd-side">
          <div className="dvd-art">{cur?.art ? <img src={cur.art.replace('100x100', '300x300')} alt="" /> : '🎤'}</div>
          <div className="min-w-0">
            {pct !== null && <p className="mb-2 font-black text-leaf">{pct >= 40 ? `Чудово! Ви співали ${pct}% часу.` : `Ви співали ${pct}% часу. Потрібно хоча б 40%.`}</p>}
            <p className="truncate text-2xl font-black">{cur?.title ?? 'Оберіть пісню'}</p>
            <p className="truncate text-base opacity-75">{cur?.sub}</p>
            <button className="dvd-btn dvd-go mt-3" disabled={!cur} onClick={() => cur?.go()}>{canSing ? '▶ Грати' : micFree ? '▶ Співати' : '▶ Стати в чергу і співати'}</button>
          </div>
        </div>
      </div>
      <p className="dvd-foot"><span><b>↑ ↓</b> вибір</span><span><b>Enter</b> грати</span><span><b>← →</b> диск</span><span><b>Esc</b> вийти</span><span>30 секунд із Apple Music · слова з LRCLIB</span></p>
    </>
  );
}
