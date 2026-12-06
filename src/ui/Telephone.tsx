import { useEffect, useRef, useState } from 'react';
import { COLORS, MAX_POINTS, WIDTHS, type Entry, type Stroke } from '../game/phone';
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
        <button className="btn btn-ghost !min-h-[44px] !px-3" disabled={off || !strokes.length} onClick={() => onChange(strokes.slice(0, -1))}>Назад</button>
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
        <ol className="tel-film" aria-label="Як змінювалася фраза">{film.map((e, i) => (
          <li key={i}><small>{e.draw ? 'Малюнок' : i ? 'Здогад' : 'Фраза'}: {name(e.by)}</small>
            {e.draw ? <Picture strokes={e.draw} label={`Малюнок: ${name(e.by)}`} /> : <b>{e.text || '(нічого)'}</b>}
          </li>))}</ol>
        {v.phase === 'show' && seat === v.gone.indexOf(false) && <button className="btn btn-primary w-full" onClick={() => onMove({ do: 'next' })}>Далі</button>}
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
      {!v.sent && <button className="btn btn-primary w-full" disabled={sending || (v.kind === 'write' && !text.trim())} onClick={() => give.current()}>Готово</button>}
    </div>
  );
}
