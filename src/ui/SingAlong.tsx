import { useEffect, useMemo, useRef, useState } from 'react';
import { HITS } from '../game/hits';
import { findLyrics, pitch, previewById, searchSongs, type Lyrics, type Preview, type Region } from './lyrics';
import { pauseMusic } from './sound';

interface Pick { title: string; artist: string; apple?: number; found?: Preview }
type Phase = 'pick' | 'loading' | 'sing';

/** Sing along to any song: its real 30-second preview plays, the real lyrics run on the screen, and the microphone says how much you sing. */
const SUGGEST = ['Queen', 'Adele', 'Coldplay', 'Imagine Dragons', 'The Weeknd', 'Dua Lipa', 'Ed Sheeran', 'ABBA'];
export function SingAlong({ stage, onWin, onHear, voice, onShare, words = true, onPhase }: {
  words?: boolean; onPhase?: (singing: boolean) => void;
  stage: (c: HTMLCanvasElement | null) => (() => void) | null; onWin: () => void; onHear: (level: number) => void;
  voice: { on: boolean; toggle: () => void }; onShare: (k: { title: string; artist: string; url: string; off: number; sec: number } | null) => void;
}) {
  const [phase, setPhase] = useState<Phase>('pick'), [region, setRegion] = useState<Region>('ua');
  useEffect(() => { onPhase?.(phase === 'sing'); }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const [query, setQuery] = useState(''), [found, setFound] = useState<Preview[]>([]), [busy, setBusy] = useState(false);
  const [now, setNow] = useState<{ pick: Preview; lyrics: Lyrics | null } | null>(null);
  const [mic, setMic] = useState<'wait' | 'on' | 'off'>('wait');
  const [pct, setPct] = useState<number | null>(null), [offset, setOffset] = useState(0);
  const ref = useRef<HTMLCanvasElement>(null), api = useRef({ stage, onWin, onHear, onShare, voice }), shift = useRef(0), going = useRef(false);
  api.current = { stage, onWin, onHear, onShare, voice }; shift.current = offset;
  // Nudging the lyrics moves them on everybody's screen too.
  useEffect(() => { if (going.current && now) api.current.onShare({ title: now.pick.title, artist: now.pick.artist, url: now.pick.url, off: offset, sec: now.pick.seconds }); }, [offset, now]);

  const hits = useMemo(() => HITS.filter((h) => h.apple), []);
  useEffect(() => {
    if (query.trim().length < 2) { setFound([]); return; }
    const t = setTimeout(() => { setBusy(true); void searchSongs(query, region).then((r) => { setFound(r); setBusy(false); }); }, 400);
    return () => clearTimeout(t);
  }, [query, region]);

  const choose = async (p: Pick) => {
    setPhase('loading'); setPct(null);
    const pre = p.found ?? (p.apple ? await previewById(p.apple) : (await searchSongs(`${p.title} ${p.artist}`, 'ua'))[0] ?? (await searchSongs(`${p.title} ${p.artist}`, 'world'))[0] ?? null);
    if (!pre) { setPhase('pick'); setBusy(false); return; }
    const lyrics = await findLyrics(pre.title, pre.artist, pre.seconds);
    // Where the 30 seconds sit in the song is not known: guess a place near the first chorus; the singer can nudge it.
    setOffset(lyrics ? Math.round(Math.max(0, (lyrics.duration || pre.seconds) * 0.3)) : 0);
    setNow({ pick: pre, lyrics }); setPhase('sing');
  };

  useEffect(() => {
    if (phase !== 'sing' || !now) return;
    const { pick, lyrics } = now, el = ref.current!, c = el.getContext('2d')!, paint = api.current.stage(el);
    const audio = new Audio(pick.url); audio.crossOrigin = 'anonymous';
    pauseMusic(true);
    // Other players hear the singer through the proximity voice chat, so it goes on while the song plays.
    const lent = !api.current.voice.on; if (lent) api.current.voice.toggle();
    audio.addEventListener('playing', () => { going.current = true; api.current.onShare({ title: pick.title, artist: pick.artist, url: pick.url, off: shift.current, sec: pick.seconds }); }, { once: true });
    let raf = 0, stopped = false, lastDraw = 0, lastHear = 0, active = 0, voiced = 0, level = 0, hz = 0, stream: MediaStream | null = null, actx: AudioContext | null = null;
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
      const t = audio.currentTime + shift.current;
      let i = -1; for (let k = 0; k < lines.length; k++) if (lines[k].t <= t) i = k; else break;
      const live = i >= 0 && (lines[i + 1]?.t ?? Infinity) - lines[i].t < 9 && t - lines[i].t < 9;
      if (an && ms - lastPitch > 50) {
        lastPitch = ms; an.getFloatTimeDomainData(buf);
        let sum = 0; for (let k = 0; k < buf.length; k++) sum += buf[k] * buf[k];
        const rms = Math.sqrt(sum / buf.length); level += (Math.min(1, rms * 9) - level) * 0.5;
        const p = rms > 0.012 ? pitch(buf, actx!.sampleRate) : { hz: 0, clarity: 0 }; hz = p.clarity > 0.5 ? p.hz : 0;
        if (live || !lines.length) { active++; if (hz) voiced++; }
        if (ms - lastHear > 900) { lastHear = ms; api.current.onHear(hz ? level : 0); }
      }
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
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(32, 372, 200, 10); c.fillStyle = hz ? '#8fe388' : '#7d8aa8'; c.fillRect(32, 372, 200 * level, 10);
        c.textAlign = 'right'; c.font = '700 16px Nunito, sans-serif'; c.fillStyle = '#cfd8ee'; c.fillText(an ? (hz ? `${Math.round(hz)} Гц` : 'Співайте!') : 'Без мікрофона', 736, 378);
        paint?.();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      stopped = true; cancelAnimationFrame(raf); audio.pause(); audio.removeEventListener('ended', finish); stream?.getTracks().forEach((t) => t.stop()); void actx?.close();
      pauseMusic(false); api.current.stage(null); api.current.onHear(0); going.current = false; api.current.onShare(null);
      if (lent && api.current.voice.on) api.current.voice.toggle();
    };
  }, [phase, now]);

  if (phase === 'loading') return <p className="py-6 text-center font-bold">Шукаю пісню і слова…</p>;
  if (phase === 'sing' && now) return (
    <>
      <canvas ref={ref} width={768} height={432} className={`mx-auto mb-3 w-full max-w-[420px] rounded-xl md:hidden ${words ? '' : 'hidden'}`} />
      <p className="mb-2 text-sm font-bold">
        {now.lyrics ? `Слова: ${now.lyrics.source}${now.lyrics.synced ? '' : ' (без точного часу)'}.` : 'Слів цієї пісні знайти не вдалося.'}
        {mic === 'off' && ' Мікрофон недоступний: бали не рахуються.'}
        {' '}Краще в навушниках: так мікрофон не чує пісню з колонок.
      </p>
      {now.lyrics && <div className="mb-2 flex items-center gap-1 text-sm">
        <span className="font-bold">Слова зсунуті:</span>
        {[-5, -1, 1, 5].map((d) => <button key={d} className="chip" onClick={() => setOffset((o) => Math.max(0, o + d))}>{d > 0 ? `+${d}` : d} с</button>)}
        <span className="ml-1">{offset} с</span>
      </div>}
      <div className="flex gap-2">
        <button className="btn btn-ghost flex-1" aria-pressed={voice.on} onClick={voice.toggle}>{voice.on ? 'Вас чують гравці' : 'Дати чути гравцям'}</button>
        <button className="btn btn-secondary flex-1" onClick={() => { setPhase('pick'); setNow(null); }}>Закінчити</button>
      </div>
    </>
  );
  const row = (title: string, sub: string, go: () => void, k: string | number) => <button key={k} className="btn btn-ghost w-full !justify-start text-left" onClick={go}><div className="min-w-0"><div className="truncate font-bold">{title}</div><div className="truncate text-xs opacity-70">{sub}</div></div></button>;
  const searching = query.trim().length >= 2;
  return (
    <div className="grid gap-2">
      {pct !== null && <p className="text-center font-bold">{pct >= 40 ? `Чудово! Ви співали ${pct}% часу.` : `Ви співали ${pct}% часу. Потрібно хоча б 40%.`}</p>}
      <div role="group" aria-label="Звідки музика" className="grid grid-cols-2 gap-1 rounded-xl bg-cream-2 p-1">
        {([['ua', '🇺🇦 Україна'], ['world', '🌍 Світ']] as const).map(([r, t]) => <button key={r} aria-pressed={region === r} className={`min-h-10 rounded-lg text-sm font-extrabold ${region === r ? 'bg-white shadow' : 'text-wood/70'}`} onClick={() => setRegion(r)}>{t}</button>)}
      </div>
      <input className="field w-full" placeholder={region === 'ua' ? 'Пісня або виконавець' : 'Song or artist'} aria-label="Пошук пісні" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="max-h-[38dvh] space-y-1 overflow-y-auto">
        {busy && <p className="text-sm">Шукаю…</p>}
        {searching && !busy && !found.length && <p className="p-2 text-sm font-bold">Нічого не знайдено</p>}
        {searching ? found.map((p, i) => row(p.title, p.artist, () => void choose({ title: p.title, artist: p.artist, found: p }), i))
          : region === 'ua' ? hits.map((h) => row(h.title, `${h.artist} · ${h.year}`, () => void choose({ title: h.title, artist: h.artist, apple: h.apple }), h.n))
          : <div className="flex flex-wrap gap-2 p-1">{SUGGEST.map((n) => <button key={n} className="chip" onClick={() => setQuery(n)}>{n}</button>)}</div>}
      </div>
      <p className="text-xs opacity-70">30 секунд із Apple Music. Слова з LRCLIB, їх буває небагато.</p>
    </div>
  );
}
