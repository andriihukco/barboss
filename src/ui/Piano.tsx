import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SONGS, isBlack, noteName, songLength, type Song } from '../game/piano';
import { Modal } from './Modals';
import { noteOn, silence } from './pianosound';
import { color } from './tokens';

export type Mode = 'free' | 'listen' | 'learn';
/** Computer keys, as on a synthesiser: the letter row is the white keys, the row above it the black ones. Each is a number of half-tones above the lowest C shown. */
const KEYS: Record<string, number> = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17 };
const KEY_OF = Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [v, k.toUpperCase()]));
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/** A piano: play the keys with a finger, the mouse or the computer keyboard, listen to a song with the keys lighting up, or learn it note by note. */
export function Piano({ onClose, onNote, onView, initial, error: failed = '' }: {
  onClose: () => void; /** Tells the hall that a key went down or up, so the others hear it too. */ onNote?: (midi: number, velocity: number, on: boolean) => void;
  /** True while the player plays: the camera goes behind the pianist. False while the songs are chosen. */ onView?: (playing: boolean) => void;
  initial?: { song: string; mode: Mode; playing?: boolean }; error?: string;
}) {
  const [phase, setPhase] = useState<'pick' | 'play'>(initial && (initial.mode !== 'free' || initial.playing) ? 'play' : 'pick');
  const [octaves] = useState(() => (innerWidth < 640 ? 2 : 3)), [low, setLow] = useState(() => (innerWidth < 640 ? 60 : 48));
  const view = useRef(onView); view.current = onView;
  useEffect(() => { view.current?.(phase === 'play'); }, [phase]);
  useEffect(() => () => view.current?.(false), []);
  const [down, setDown] = useState<ReadonlySet<number>>(new Set()), [lit, setLit] = useState<number | null>(null), [wrong, setWrong] = useState(0);
  const [mode, setMode] = useState<Mode>(initial?.mode ?? 'free'), [songId, setSongId] = useState(initial?.song ?? SONGS[0].id), [step, setStep] = useState(0), [tempo, setTempo] = useState(1);
  const [solfege, setSolfege] = useState(true), [error, setError] = useState(failed), [done, setDone] = useState(false);
  const tell = useRef(onNote); tell.current = onNote;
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
  const stop = useCallback(() => { for (const t of timers.current) clearTimeout(t); timers.current = []; setLit(null); setMode('free'); setStep(0); setDone(false); }, []);
  useEffect(() => () => { for (const t of timers.current) clearTimeout(t); silence(); }, []);

  // A key the player hits while learning: the right one moves on, a wrong one shakes the screen a little.
  const hit = useCallback((midi: number) => {
    press(midi);
    if (mode !== 'learn') return;
    if (midi !== song.notes[step]?.midi) { setWrong((w) => w + 1); return; }
    const next = step + 1;
    if (next >= song.notes.length) { setDone(true); setLit(null); setStep(next); } else { setStep(next); setLit(song.notes[next].midi); }
  }, [press, mode, song, step]);

  const listen = useCallback((s: Song) => {
    stop(); setPhase('play'); setMode('listen'); setSongId(s.id);
    const beat = 60000 / (s.bpm * tempo); let at = 250;
    s.notes.forEach((x, i) => {
      timers.current.push(window.setTimeout(() => { setLit(x.midi); press(x.midi, 0.7); setStep(i + 1); }, at));
      timers.current.push(window.setTimeout(() => { release(x.midi); }, at + x.beats * beat * 0.92));
      at += x.beats * beat;
    });
    timers.current.push(window.setTimeout(() => { setLit(null); setMode('free'); setStep(0); }, at + 300));
  }, [stop, tempo, press, release]);
  const learn = (s: Song) => { stop(); setPhase('play'); setSongId(s.id); setMode('learn'); setLit(s.notes[0].midi); setStep(0); setDone(false); };

  useEffect(() => {
    if (initial?.mode === 'learn') learn(SONGS.find((s) => s.id === initial.song) ?? SONGS[0]);
    // The game opens the screen once; nothing else should restart a song.
  }, []);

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

  const back = () => { stop(); setPhase('pick'); };
  const label = (m: number) => noteName(m, solfege).replace(/\d/, (d) => (m % 12 === 0 ? d : ''));
  const key = (m: number, black: boolean) => {
    const on = down.has(m), guide = lit === m;
    return {
      type: 'button' as const, 'aria-label': noteName(m, solfege), 'aria-pressed': on, tabIndex: -1,
      onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); hit(m); }, onPointerUp: () => release(m), onPointerLeave: () => release(m), onPointerEnter: (e: React.PointerEvent) => { if (e.buttons) hit(m); },
      style: { background: on ? (black ? color.cherryDark : '#f6d9a3') : guide ? color.gold : black ? color.wood : '#fff', color: black ? '#fff' : color.wood, boxShadow: guide ? `0 0 0 3px ${color.gold}, 0 0 18px ${color.gold}` : undefined },
      className: `touch-none select-none text-[11px] font-extrabold ${black ? 'absolute top-0 z-10 h-[60%] rounded-b-md border border-black/60' : 'relative h-full min-w-0 flex-1 rounded-b-lg border border-wood/35'} flex items-end justify-center pb-1 transition-colors`,
    };
  };
  const total = song.notes.length, shown = whites.length;
  const board = (
    <div key={wrong} className={`relative flex h-[min(24dvh,170px)] w-full ${wrong ? 'pin-shake' : ''}`} role="group" aria-label="Клавіатура" style={{ background: color.wood2, padding: '10px 6px 4px', borderRadius: 14 }}>
      <div className="relative flex h-full w-full">
        {whites.map((m) => <button key={m} {...key(m, false)}>{label(m)}<span className="absolute top-1 text-[10px] font-black opacity-40">{KEY_OF[m - low] ?? ''}</span></button>)}
        {Array.from({ length: top - low + 1 }, (_, i) => low + i).filter(isBlack).map((m) => {
          const before = whites.filter((w) => w < m).length, w = 100 / shown;
          return <button key={m} {...key(m, true)} style={{ ...key(m, true).style, left: `${before * w - w * 0.3}%`, width: `${w * 0.6}%` }}><span className="mb-1 text-[10px] font-black text-cream/60">{KEY_OF[m - low] ?? ''}</span></button>;
        })}
      </div>
    </div>
  );

  // While playing, only a board across the top of the screen is drawn: below it the camera shows the pianist from behind, sitting at the piano.
  if (phase === 'play') {
    return (
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 p-2 pt-[max(0.5rem,env(safe-area-inset-top))]" role="dialog" aria-label="Рояль">
        <div className="panel pointer-events-auto mx-auto grid w-full max-w-[980px] gap-2 p-2 text-wood">
          <div className="flex flex-wrap items-center gap-2">
            <b className="min-w-0 flex-1 truncate">{mode === 'free' ? 'Вільна гра' : song.title}</b>
            {mode !== 'free' && <button className="chip" onClick={stop}>Зупинити</button>}
            <button className="chip" onClick={back}>Пісні</button>
            <button className="chip" onClick={() => { stop(); onClose(); }}>Вийти</button>
          </div>
          {error && <p role="alert" className="rounded-xl bg-cherry p-2 text-sm font-bold text-white">{error}</p>}
          {mode !== 'free' && (
            <div role="status">
              <div className="h-2 overflow-hidden rounded-full bg-wood/15" aria-hidden><div className="h-full" style={{ width: `${(step / total) * 100}%`, background: color.gold }} /></div>
              <p className="mt-1 text-sm font-bold">{done ? 'Браво! Ви зіграли всю пісню.' : mode === 'learn' ? `Тисніть підсвічену клавішу: ${noteName(song.notes[step]?.midi ?? 60, solfege)} (${step + 1} з ${total})` : `Грає: ${step} з ${total}`}</p>
            </div>
          )}
          {board}
          <div className="flex flex-wrap items-center gap-2">
            <button className="chip" onClick={() => setLow((l) => Math.max(36, l - 12))} aria-label="Октава нижче">← Октава</button>
            <button className="chip" onClick={() => setLow((l) => Math.min(60, l + 12))} aria-label="Октава вище">Октава →</button>
            <button className="chip" aria-pressed={solfege} onClick={() => setSolfege(!solfege)}>{solfege ? 'До Ре Мі' : 'C D E'}</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Modal title="Рояль" onClose={() => { stop(); onClose(); }} screen max={980}>
      {error && <p role="alert" className="mb-2 rounded-xl bg-cherry p-2 text-sm font-bold text-white">{error}</p>}
      <p className="mb-3 text-[14px] font-bold text-wood/75">Оберіть пісню: її можна послухати або вивчити по нотах. Під час гри камера стане за вашою спиною, а клавіатура з’явиться вгорі. Грати можна пальцем, мишею або клавішами комп’ютера ({KEY_OF[0]}, {KEY_OF[2]}, {KEY_OF[4]}… білі, {KEY_OF[1]}, {KEY_OF[3]}… чорні).</p>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" onClick={() => { stop(); setPhase('play'); }}>Грати вільно</button>
        <button className="chip" aria-pressed={solfege} onClick={() => setSolfege(!solfege)}>{solfege ? 'Назви нот: До Ре Мі' : 'Назви нот: C D E'}</button>
        <label className="ml-auto flex items-center gap-2 text-sm font-bold">Темп пісні
          <input type="range" min={0.5} max={1.5} step={0.1} value={tempo} onChange={(e) => setTempo(Number(e.target.value))} aria-label="Темп пісні" /><span className="w-10 tabular-nums">{Math.round(tempo * 100)}%</span></label>
      </div>
      <h3 className="mb-2 text-sm font-black">Пісні ({SONGS.length})</h3>
      <ul className="grid gap-2 md:grid-cols-2" aria-label="Пісні">
        {SONGS.map((s) => (
          <li key={s.id} className="grid gap-2 rounded-2xl border border-wood/15 p-3">
            <div className="min-w-0 leading-tight"><b className="block text-lg">{s.title}</b><span className="block text-[13px] text-wood/75">{s.by} · {mmss(songLength(s) / tempo)} · {s.notes.length} нот</span></div>
            <div className="grid grid-cols-2 gap-2"><button className="btn btn-primary" onClick={() => listen(s)}>Слухати</button><button className="btn btn-ghost" onClick={() => learn(s)}>Вчити</button></div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs font-bold text-wood/60">Усі мелодії — загальнодоступні (їхні автори жили давно або це народні пісні), звук синтезується в браузері, нічого не завантажується.</p>
    </Modal>
  );
}
