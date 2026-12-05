import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SONGS, isBlack, noteName, type Song } from '../game/piano';
import { Modal } from './Modals';
import { noteOn, silence } from './pianosound';
import { color } from './tokens';

export type Mode = 'free' | 'listen' | 'learn';
/** Computer keys, as on a synthesiser: the letter row is the white keys, the row above it the black ones. Each is a number of half-tones above the lowest C shown. */
const KEYS: Record<string, number> = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17 };
const KEY_OF = Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [v, k.toUpperCase()]));
const IDLE = 90;
const stars = (n: number) => (n < 25 ? 1 : n < 40 ? 2 : 3);
const fine = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;

/** A piano: play the keys with a finger, the mouse or the computer keyboard, listen to a song with the keys lighting up, or learn it note by note. */
export function Piano({ onClose, onNote, onView, onLight, onSong, initial, error: failed = '' }: {
  onClose: () => void; /** Tells the hall that a key went down or up, so the others hear it too. */ onNote?: (midi: number, velocity: number, on: boolean) => void;
  /** True while the player plays: the camera goes behind the pianist. False while the songs are chosen. */ onView?: (playing: boolean) => void;
  /** A song played for pay starts (its id) or ends (null): the server watches the notes and pays. */ onSong?: (id: string | null) => void;
  /** The key to play next, so the real piano can light it as well. */ onLight?: (midi: number | null) => void;
  initial?: { song: string; mode: Mode; playing?: boolean }; error?: string;
}) {
  const [phase, setPhase] = useState<'pick' | 'play'>(initial && (initial.mode !== 'free' || initial.playing) ? 'play' : 'pick');
  const [octaves] = useState(() => (innerWidth < 640 ? 2 : 3)), [low, setLow] = useState(() => (innerWidth < 640 ? 60 : 48));
  const view = useRef(onView); view.current = onView;
  const light = useRef(onLight); light.current = onLight;
  useEffect(() => { view.current?.(phase === 'play'); }, [phase]);
  useEffect(() => () => { view.current?.(false); light.current?.(null); }, []);
  const [down, setDown] = useState<ReadonlySet<number>>(new Set()), [lit, setLit] = useState<number | null>(null), [wrong, setWrong] = useState(0);
  useEffect(() => { light.current?.(lit); }, [lit]);
  const [mode, setMode] = useState<Mode>(initial?.mode ?? 'free'), [songId, setSongId] = useState(initial?.song ?? SONGS[0].id), [step, setStep] = useState(0), [slow, setSlow] = useState(false);
  const tempo = slow ? 0.65 : 1, [error, setError] = useState(failed), [done, setDone] = useState(false);
  const tell = useRef(onNote); tell.current = onNote;
  const told = useRef(onSong); told.current = onSong;
  const [paid, setPaid] = useState<{ pay: number } | null>(null), [idle, setIdle] = useState(0), seen = useRef(Date.now()), close = useRef(onClose); close.current = onClose;
  const song = SONGS.find((s) => s.id === songId) ?? SONGS[0], offs = useRef(new Map<number, () => void>()), timers = useRef<number[]>([]);
  const top = low + 12 * octaves, whites = useMemo(() => Array.from({ length: top - low + 1 }, (_, i) => low + i).filter((m) => !isBlack(m)), [low, top]);

  const press = useCallback((midi: number, velocity = 0.8) => {
    if (offs.current.has(midi)) return;
    try { offs.current.set(midi, noteOn(midi, velocity)); } catch { setError('Звук недоступний у цьому браузері'); return; }
    tell.current?.(midi, velocity, true); setDown((d) => new Set(d).add(midi));
  }, []);
  const release = useCallback((midi: number) => {
    if (offs.current.has(midi)) tell.current?.(midi, 0, false);
    offs.current.get(midi)?.(); offs.current.delete(midi);
    setDown((d) => { const n = new Set(d); n.delete(midi); return n; });
  }, []);
  const stop = useCallback(() => { for (const t of timers.current) clearTimeout(t); timers.current = []; setLit(null); setMode('free'); setStep(0); setDone(false); setPaid(null); told.current?.(null); }, []);
  useEffect(() => () => { for (const t of timers.current) clearTimeout(t); silence(); told.current?.(null); }, []);
  // The server says what a finished song earned.
  useEffect(() => {
    const f = (e: Event) => setPaid({ pay: (e as CustomEvent<{ pay: number }>).detail.pay });
    addEventListener('bb-piano-pay', f); return () => removeEventListener('bb-piano-pay', f);
  }, []);
  // Whoever walks away from the piano is sent back to the bar: nothing is touched for 90 seconds, a reminder shows during the last 20.
  useEffect(() => {
    const touch = () => { seen.current = Date.now(); };
    for (const n of ['pointerdown', 'pointermove', 'keydown']) addEventListener(n, touch);
    const t = setInterval(() => { const quiet = (Date.now() - seen.current) / 1000; setIdle(quiet); if (quiet >= IDLE) { silence(); close.current(); } }, 1000);
    return () => { for (const n of ['pointerdown', 'pointermove', 'keydown']) removeEventListener(n, touch); clearInterval(t); };
  }, []);

  // A key the player hits while learning: the right one moves on, a wrong one shakes the board a little.
  const hit = useCallback((midi: number) => {
    press(midi);
    if (mode !== 'learn') return;
    if (midi !== song.notes[step]?.midi) { setWrong((w) => w + 1); return; }
    const next = step + 1;
    if (next >= song.notes.length) { setDone(true); setLit(null); setStep(next); } else { setStep(next); setLit(song.notes[next].midi); }
  }, [press, mode, song, step]);

  const listen = useCallback((s: Song) => {
    stop(); setPhase('play'); setMode('listen'); setSongId(s.id);
    const beat = 60000 / (s.bpm * tempo); let at = 400;
    s.notes.forEach((x, i) => {
      timers.current.push(window.setTimeout(() => { seen.current = Date.now(); setLit(x.midi); press(x.midi, 0.7); setStep(i + 1); }, at));
      timers.current.push(window.setTimeout(() => { release(x.midi); }, at + x.beats * beat * 0.92));
      at += x.beats * beat;
    });
    timers.current.push(window.setTimeout(() => { setLit(null); setMode('free'); setStep(0); }, at + 300));
  }, [stop, tempo, press, release]);
  const learn = (s: Song) => { stop(); setPhase('play'); setSongId(s.id); setMode('learn'); setLit(s.notes[0].midi); setStep(0); setDone(false); told.current?.(s.id); };

  useEffect(() => {
    if (initial?.mode === 'learn') learn(SONGS.find((s) => s.id === initial.song) ?? SONGS[0]);
    // The game opens the screen once; nothing else should restart a song.
  }, []);

  const back = () => { stop(); setPhase('pick'); };
  useEffect(() => {
    const map = (e: KeyboardEvent) => (e.ctrlKey || e.metaKey || e.altKey ? undefined : KEYS[e.key.toLowerCase()]);
    const dn = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase === 'play') return back();
      if (e.repeat) return;
      if (e.key === 'ArrowLeft') return setLow((l) => Math.max(36, l - 12));
      if (e.key === 'ArrowRight') return setLow((l) => Math.min(60, l + 12));
      const k = map(e); if (k !== undefined && low + k <= top) { e.preventDefault(); hit(low + k); }
    };
    const up = (e: KeyboardEvent) => { const k = map(e); if (k !== undefined) release(low + k); };
    addEventListener('keydown', dn); addEventListener('keyup', up);
    return () => { removeEventListener('keydown', dn); removeEventListener('keyup', up); };
  }, [low, top, hit, release, phase]);

  /** Names only on the C keys and on the key to play, so the board stays clean. */
  const label = (m: number) => (m % 12 === 0 || m === lit ? noteName(m, true).replace(/\d/, (d) => (m % 12 === 0 ? d : '')) : '');
  const key = (m: number, black: boolean) => {
    const on = down.has(m), guide = lit === m;
    return {
      type: 'button' as const, 'aria-label': noteName(m, true), 'aria-pressed': on, tabIndex: -1,
      onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); hit(m); }, onPointerUp: () => release(m), onPointerLeave: () => release(m), onPointerEnter: (e: React.PointerEvent) => { if (e.buttons) hit(m); },
      style: { background: on ? (black ? color.cherryDark : '#f6d9a3') : guide ? color.gold : black ? color.wood : '#fff', color: black ? '#fff' : color.wood, boxShadow: guide ? `0 0 0 3px ${color.gold}, 0 0 18px ${color.gold}` : undefined, transform: on ? 'translateY(2px)' : undefined },
      className: `touch-none select-none text-[11px] font-extrabold ${black ? 'absolute top-0 z-10 h-[60%] rounded-b-md border border-black/60' : 'relative h-full min-w-0 flex-1 rounded-b-lg border border-wood/35'} flex items-end justify-center pb-1`,
    };
  };
  const total = song.notes.length, shown = whites.length;
  const board = (
    <div key={wrong} className={`relative flex h-[min(18dvh,128px)] w-full ${wrong ? 'pin-shake' : ''}`} role="group" aria-label="Клавіатура" style={{ background: color.wood2, padding: '8px 6px 3px', borderRadius: 14 }}>
      <div className="relative flex h-full w-full">
        {whites.map((m) => <button key={m} {...key(m, false)}>{label(m)}{fine && KEY_OF[m - low] && <span className="absolute top-0.5 text-[9px] font-black opacity-30">{KEY_OF[m - low]}</span>}</button>)}
        {Array.from({ length: top - low + 1 }, (_, i) => low + i).filter(isBlack).map((m) => {
          const before = whites.filter((w) => w < m).length, w = 100 / shown;
          return <button key={m} {...key(m, true)} style={{ ...key(m, true).style, left: `${before * w - w * 0.3}%`, width: `${w * 0.6}%` }} />;
        })}
      </div>
    </div>
  );

  // While playing, only a slim bar and the board are drawn across the top: below them the camera shows the pianist from behind, with the real keys lit.
  if (phase === 'play') {
    return (
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 p-2 pt-[max(0.5rem,env(safe-area-inset-top))]" role="dialog" aria-label="Рояль">
        <div className="panel pointer-events-auto mx-auto grid w-full max-w-[860px] gap-1.5 !p-2 text-wood">
          <div className="flex items-center gap-2">
            <button className="chip" onClick={back} aria-label="До списку пісень">‹</button>
            <div className="min-w-0 flex-1" role="status">
              <b className="block truncate text-sm leading-tight">{idle >= IDLE - 20 ? `Ви ще тут? ${Math.max(0, Math.ceil(IDLE - idle))}` : done ? (paid?.pay ? `Браво! +${paid.pay} ₴` : paid ? 'Без нагороди' : 'Рахуємо…') : mode === 'free' ? 'Вільна гра' : mode === 'learn' ? `${song.title} · ₴` : song.title}</b>
              {mode !== 'free' && <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-wood/15" aria-hidden><div className="h-full transition-[width]" style={{ width: `${(step / total) * 100}%`, background: color.gold }} /></div>}
            </div>
            {mode !== 'free' && <button className="chip" aria-pressed={slow} onClick={() => setSlow(!slow)} aria-label="Повільніше">🐢</button>}
            {(mode !== 'free' || done) && <button className="chip" onClick={() => (done ? learn(song) : stop())} aria-label={done ? 'Ще раз' : 'Зупинити'}>{done ? '↻' : '■'}</button>}
            <button className="chip" onClick={() => { stop(); onClose(); }} aria-label="Вийти">✕</button>
          </div>
          {error && <p role="alert" className="rounded-xl bg-cherry p-1.5 text-sm font-bold text-white">{error}</p>}
          <div className="flex items-stretch gap-1.5">
            <button className="chip !px-2" onClick={() => setLow((l) => Math.max(36, l - 12))} aria-label="Октава нижче" disabled={low <= 36}>◀</button>
            <div className="min-w-0 flex-1">{board}</div>
            <button className="chip !px-2" onClick={() => setLow((l) => Math.min(60, l + 12))} aria-label="Октава вище" disabled={low >= 60}>▶</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Modal title="Рояль" onClose={() => { stop(); onClose(); }} screen max={900}>
      {error && <p role="alert" className="mb-2 rounded-xl bg-cherry p-2 text-sm font-bold text-white">{error}</p>}
      <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Пісні">
        <li><button className="btn btn-primary h-full min-h-[92px] w-full !text-lg" onClick={() => { stop(); setPhase('play'); }}>🎹 Вільна гра</button></li>
        {SONGS.map((s) => (
          <li key={s.id} className="grid gap-2 rounded-2xl border border-wood/15 p-3">
            <div className="flex items-baseline justify-between gap-2"><b className="min-w-0 truncate text-base">{s.title.replace(/ \(.*\)$/, '')}</b><span style={{ color: color.gold }} aria-label={`Складність ${stars(s.notes.length)} з 3`}>{'★'.repeat(stars(s.notes.length))}<span className="text-wood/20">{'★'.repeat(3 - stars(s.notes.length))}</span></span></div>
            <div className="grid grid-cols-2 gap-2"><button className="btn btn-ghost" onClick={() => listen(s)}>▶ Слухати</button><button className="btn btn-primary" onClick={() => learn(s)}>🎹 Грати ₴</button></div>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
