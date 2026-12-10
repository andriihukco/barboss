import { useEffect, useRef, useState } from 'react';
import { SKIN, skinAt, toneOf, type Appearance } from '../models/look';
import { BUILDS, SHAPE_MAX, SHAPE_MIN, heightFactor } from '../models/shape';
import { STANDING } from '../models/Person';
import { Dice } from './Nick';

/** A slider that shows its value at once and tells the figure a moment later (every change builds the body again). */
function Slider({ label, value, min = SHAPE_MIN, max = SHAPE_MAX, step = 5, show, onChange, track }: { label: string; value: number; min?: number; max?: number; step?: number; show: string; onChange: (v: number) => void; track?: string }) {
  const [now, setNow] = useState(value), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => setNow(value), [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const move = (v: number) => { setNow(v); clearTimeout(timer.current); timer.current = setTimeout(() => onChange(v), 90); };
  return (
    <label className="grid gap-1 text-sm font-bold">
      <span className="flex items-baseline justify-between"><span>{label}</span><output className="text-xs font-extrabold text-wood/70">{show}</output></span>
      <input type="range" className="body-range h-11 w-full" style={track ? ({ '--track': track } as React.CSSProperties) : undefined} min={min} max={max} step={step} value={now} aria-label={label} aria-valuetext={show}
        onChange={(e) => move(Number(e.target.value))} onPointerUp={() => { clearTimeout(timer.current); onChange(now); }} onKeyUp={() => { clearTimeout(timer.current); onChange(now); }} />
    </label>
  );
}

const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
/** Height in centimetres, the build in five steps, the muscles, and the tone of the skin. Free for everybody. */
export function BodyFields({ look, onChange }: { look: Appearance; onChange: (a: Appearance) => void }) {
  const set = (patch: Partial<Appearance>) => {
    const next = { ...look, ...patch };
    for (const k of ['height', 'build', 'muscle'] as const) if (!next[k]) delete next[k];
    onChange(next);
  };
  const cm = Math.round(STANDING[look.gender] * 100 * heightFactor(look)), tone = toneOf(look.skin);
  const rnd = (n: number) => Math.round((Math.random() * 2 - 1) * n / 5) * 5;
  const plain = !look.height && !look.build && !look.muscle;
  return (
    <div className="grid gap-4">
      <div className="flex gap-2">
        <button type="button" className="btn btn-ghost !min-h-11 grow" onClick={() => set({ height: rnd(100), build: BUILDS[Math.floor(Math.random() * BUILDS.length)][0], muscle: rnd(100), skin: skinAt(Math.round(Math.random() * 100)) })}><Dice /> Випадкове тіло</button>
        <button type="button" className="btn btn-ghost !min-h-11" disabled={plain} onClick={() => set({ height: 0, build: 0, muscle: 0 })}>Скинути</button>
      </div>
      <Slider label="Зріст" value={look.height ?? 0} show={`${cm} см`} onChange={(height) => set({ height })} />
      <div role="group" aria-label="Статура">
        <h3 className="mb-1.5 text-sm font-extrabold">Статура</h3>
        <div className="grid grid-cols-5 gap-2">{BUILDS.map(([v, t]) => <button key={t} type="button" className="chip !min-h-11 justify-center" aria-pressed={(look.build ?? 0) === v} onClick={() => set({ build: v })}>{t}</button>)}</div>
      </div>
      <Slider label="М’язи" value={look.muscle ?? 0} show={look.muscle ? sign(look.muscle) : '0'} onChange={(muscle) => set({ muscle })} />
      <Slider label="Тон шкіри" value={tone} min={0} max={100} step={1} show={`${tone}`} track={`linear-gradient(90deg, ${SKIN.join(', ')})`} onChange={(t) => set({ skin: skinAt(t) })} />
    </div>
  );
}
