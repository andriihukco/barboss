import { useEffect, useRef, useState } from 'react';
import { COLORS, MAX_POINTS, WIDTHS, partial, pointsOf, replayTime, type Entry, type Stroke } from '../game/phone';
import './games.css';
import './party.css';

export interface TelephoneView {
  phase: 'play' | 'show' | 'over'; step: number; steps: number; left: number; gone: boolean[];
  kind?: 'write' | 'draw'; before?: Entry | null; sent?: boolean; ready?: number; of?: number;
  chain?: number; chains?: number; film?: Entry[];
}
const COLOR_NAMES = ['Чорний', 'Білий', 'Червоний', 'Жовтий', 'Зелений', 'Синій', 'Фіолетовий', 'Коричневий'];

/** Draws strokes onto a square canvas of any size. */
export function paint(c: CanvasRenderingContext2D, strokes: Stroke[], size: number): void {
  c.fillStyle = '#fffaf2'; c.fillRect(0, 0, size, size);
  const k = size / 256;
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const s of strokes) {
    c.strokeStyle = COLORS[s[0]]; c.lineWidth = WIDTHS[s[1]] * k; c.beginPath(); c.moveTo(s[2] * k, s[3] * k);
    if (s.length === 4) c.lineTo(s[2] * k + 0.1, s[3] * k);
    for (let i = 4; i < s.length; i += 2) c.lineTo(s[i] * k, s[i + 1] * k);
    c.stroke();
  }
}

/** A finished drawing. */
export function Picture({ strokes, label }: { strokes: Stroke[]; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current?.getContext('2d'); if (c) paint(c, strokes, 512); }, [strokes]);
  return <canvas ref={ref} width={512} height={512} className="tel-canvas" role="img" aria-label={strokes.length ? label : `${label}: порожньо`} />;
}

/** Reduced motion: replays end at once. */
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A drawing that draws itself again, line by line in the order it was drawn. `onDone` when the last line is in. */
export function Replay({ strokes, label, onDone }: { strokes: Stroke[]; label: string; onDone?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const c = ref.current?.getContext('2d'), total = pointsOf(strokes), ms = replayTime(strokes);
    if (!c) return;
    if (!total || still()) { paint(c, strokes, 512); done.current?.(); return; }
    let raf = 0, t0 = 0, shown = -1;
    const frame = (t: number) => {
      t0 ||= t;
      const n = Math.min(total, Math.ceil(((t - t0) / ms) * total));
      if (n !== shown) { shown = n; paint(c, partial(strokes, n), 512); }
      if (n < total) raf = requestAnimationFrame(frame); else done.current?.();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [strokes]);
  return <canvas ref={ref} width={512} height={512} className="tel-canvas" role="img" aria-label={strokes.length ? label : `${label}: порожньо`} />;
}

/** A guess that types itself in, as if written now. Screen readers get the whole text at once. */
export function Typed({ text, onDone }: { text: string; onDone?: () => void }) {
  const [n, setN] = useState(() => (still() ? text.length : 0)), done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (still() || !text) { setN(text.length); done.current?.(); return; }
    setN(0);
    let i = 0;
    const step = Math.max(25, Math.min(70, 900 / text.length)), id = setInterval(() => { i++; setN(i); if (i >= text.length) { clearInterval(id); done.current?.(); } }, step);
    return () => clearInterval(id);
  }, [text]);
  return <b aria-label={text || '(нічого)'}><span aria-hidden>{text ? text.slice(0, n) : '(нічого)'}</span>{text && n < text.length && <span className="tel-caret" aria-hidden>|</span>}</b>;
}

/** One entry of a chain: the newest one plays (drawing redraws, guess types in), older ones stand still. */
function Frame({ e, i, name, live, onDone }: { e: Entry; i: number; name: string; live: boolean; onDone?: () => void }) {
  const what = e.draw ? 'Малюнок' : i ? 'Здогад' : 'Фраза';
  return (
    <li><small>{what}: {name}</small>
      {e.draw ? (live ? <Replay strokes={e.draw} label={`Малюнок: ${name}`} onDone={onDone} /> : <Picture strokes={e.draw} label={`Малюнок: ${name}`} />)
        : live ? <Typed text={e.text ?? ''} onDone={onDone} /> : <b>{e.text || '(нічого)'}</b>}
    </li>
  );
}

/** The clip of the whole game: every chain from its first phrase to its last guess, each drawing drawn again. Plays by itself; can be skipped or watched again. */
export function Reel({ chains, names }: { chains: Entry[][]; names: string[] }) {
  const list = chains.filter((c) => c?.length), [at, setAt] = useState<[number, number] | null>(null), box = useRef<HTMLOListElement>(null);
  const name = (p: number) => names[p] ?? 'Гість';
  // After an entry has played, a short pause, then the next one; after a chain, the next chain.
  const next = () => setTimeout(() => setAt((a) => { if (!a) return a; const [c, e] = a; return e + 1 < list[c].length ? [c, e + 1] : c + 1 < list.length ? [c + 1, 0] : null; }), 700);
  useEffect(() => { box.current?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); }, [at]);
  if (!list.length) return null;
  if (!at) return <button className="btn btn-primary w-full" onClick={() => setAt([0, 0])}>Переглянути, як малювали</button>;
  const [c, e] = at;
  return (
    <section className="tel-reel" aria-label="Як малювали і вгадували">
      <p className="mb-2 font-black" role="status">Історія {c + 1} з {list.length}</p>
      <ol ref={box} className="tel-film">{list[c].slice(0, e + 1).map((x, i) => <Frame key={`${c}-${i}`} e={x} i={i} name={name(x.by)} live={i === e} onDone={i === e ? next : undefined} />)}</ol>
      <button className="btn btn-ghost mt-2 w-full" onClick={() => setAt(null)}>Пропустити</button>
    </section>
  );
}

/** A drawing pad: a finger or a mouse draws, colours and pen sizes below it. */
export function Sketch({ strokes, onChange, off }: { strokes: Stroke[]; onChange: (s: Stroke[]) => void; off?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), [color, setColor] = useState(0), [width, setWidth] = useState(1), live = useRef<Stroke | null>(null), list = useRef(strokes);
  list.current = strokes;
  useEffect(() => { const c = ref.current?.getContext('2d'); if (c) paint(c, strokes, 512); }, [strokes]);
  const at = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return [Math.round(Math.max(0, Math.min(255, ((e.clientX - r.left) / r.width) * 256))), Math.round(Math.max(0, Math.min(255, ((e.clientY - r.top) / r.height) * 256)))]; };
  const points = () => list.current.reduce((n, s) => n + (s.length - 2) / 2, 0);
  const down = (e: React.PointerEvent) => { if (off || points() >= MAX_POINTS) return; ref.current!.setPointerCapture(e.pointerId); live.current = [color, width, ...at(e)]; onChange([...list.current, live.current]); };
  const move = (e: React.PointerEvent) => {
    const s = live.current; if (!s) return;
    const [x, y] = at(e), lx = s[s.length - 2], ly = s[s.length - 1];
    if (Math.abs(x - lx) + Math.abs(y - ly) < 2 || points() >= MAX_POINTS) return;
    s.push(x, y); onChange([...list.current.slice(0, -1), s]);
  };
  const up = () => { live.current = null; };
  return (
    <div className="tel-pad">
      <canvas ref={ref} width={512} height={512} className="tel-canvas" data-off={off} aria-label="Полотно для малюнка" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className="tel-tools" role="toolbar" aria-label="Пензель">
        {COLORS.map((c, i) => <button key={c} className="tel-color" style={{ background: c }} aria-label={COLOR_NAMES[i]} aria-pressed={color === i} disabled={off} onClick={() => setColor(i)} />)}
        {WIDTHS.map((w, i) => <button key={w} className="tel-width" aria-label={`Товщина ${i + 1}`} aria-pressed={width === i} disabled={off} onClick={() => setWidth(i)}><span style={{ width: 4 + w, height: 4 + w }} /></button>)}
        <button className="btn btn-ghost !min-h-[44px] !px-3" disabled={off || !strokes.length} aria-label="Скасувати останню лінію" onClick={() => onChange(strokes.slice(0, -1))}>Скасувати</button>
      </div>
    </div>
  );
}

/** «Зіпсований телефон»: write, draw what you got, write what the drawing shows; then watch every chain. */
export function Telephone({ v, seat, names, sending, onMove }: { v: TelephoneView; seat: number; names: string[]; sending?: boolean; onMove: (m: object) => void }) {
  const [text, setText] = useState(''), [strokes, setStrokes] = useState<Stroke[]>([]), give = useRef<() => void>(() => undefined);
  useEffect(() => { setText(''); setStrokes([]); }, [v.step]);
  give.current = () => { if (v.phase === 'play' && !v.sent) onMove(v.kind === 'draw' ? { do: 'give', draw: strokes } : { do: 'give', text }); };
  // The page goes as it is when time runs out.
  useEffect(() => { if (v.phase === 'play' && !v.sent && v.left <= 1) give.current(); }, [v.left, v.phase, v.sent]);
  const name = (p: number) => names[p] ?? 'Гість';
  if (v.phase !== 'play') {
    const film = v.film ?? [];
    return (
      <div className="tel">
        <p className="game-note" role="status">{v.phase === 'over' ? 'Усе показали' : `Ланцюжок ${(v.chain ?? 0) + 1} з ${v.chains}`}</p>
        <ol className="tel-film" aria-label="Як змінювалася фраза">{film.map((e, i) => <Frame key={`${v.chain}-${i}`} e={e} i={i} name={name(e.by)} live={v.phase === 'show' && i === film.length - 1} />)}</ol>
        {v.phase === 'show' && seat === v.gone.indexOf(false) && <button className="btn btn-primary tel-go w-full" onClick={() => onMove({ do: 'next' })}>Далі</button>}
      </div>
    );
  }
  const first = v.step === 0, prompt = v.before;
  return (
    <div className="tel">
      <p className="game-note" role="status">Крок {v.step + 1} з {v.steps} · {v.left} с{v.sent ? ` · готові ${v.ready} з ${v.of}` : ''}</p>
      {prompt && (prompt.draw ? <div className="tel-prompt"><small>Що тут намальовано?</small><Picture strokes={prompt.draw} label="Малюнок, який треба описати" /></div>
        : <div className="tel-prompt"><small>Намалюйте це</small><b>{prompt.text || '(нічого: малюйте що завгодно)'}</b></div>)}
      {v.sent ? <p className="tel-wait" role="status">Готово. Чекаємо на інших</p>
        : v.kind === 'draw' ? <Sketch strokes={strokes} onChange={setStrokes} off={sending} />
          : <input className="tel-text" value={text} maxLength={80} autoFocus onChange={(e) => setText(e.target.value)} aria-label={first ? 'Ваша фраза' : 'Що на малюнку'} placeholder={first ? 'Напишіть фразу, яку треба намалювати' : 'Опишіть малюнок'} />}
      {!v.sent && <button className="btn btn-primary tel-go w-full" disabled={sending || (v.kind === 'write' && !text.trim())} onClick={() => give.current()}>Готово</button>}
    </div>
  );
}
