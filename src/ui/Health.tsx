import { overall, type Body } from '../game/body';
import type { CigState } from '../scene/cigarette';

const mix = (from: number[], to: number[], k: number) => `rgb(${from.map((f, i) => Math.round(f + (to[i] - f) * k)).join(' ')})`;
const word = (v: number) => (v > 80 ? 'добре' : v > 50 ? 'терпимо' : v > 25 ? 'погано' : 'критично');
/** Low-poly organs: each is a fan of flat triangles around a centre, alternately lit and shaded. */
const shade = (c: string, k: number) => c.replace(/\d+/g, (n) => String(Math.round(Math.min(255, Number(n) * k))));
type Pt = [number, number];
const fan = (c: Pt, ring: Pt[], base: string, stroke: string) => ring.map((p, i) => {
  const q = ring[(i + 1) % ring.length], fill = shade(base, [1.12, 0.9, 1.02, 0.8][i % 4]);
  return <polygon key={i} points={`${c} ${p} ${q}`} fill={fill} stroke={stroke} strokeWidth="0.8" strokeLinejoin="miter" />;
});
const spot = ([x, y]: Pt) => <polygon key={x + y * 99} points={`${x},${y - 3.2} ${x + 3.2},${y} ${x},${y + 3.2} ${x - 3.2},${y}`} opacity={0.75} />;
const flip = (ring: Pt[]): Pt[] => ring.map(([x, y]) => [64 - x, y] as Pt).reverse();
/** Healthy organs are pink and red; damaged ones turn grey and spotted. */
export const Lungs = ({ v }: { v: number }) => {
  const left: Pt[] = [[27, 18], [20, 10], [11, 14], [6, 28], [6, 44], [12, 50], [22, 48], [27, 40]], base = mix([62, 54, 52], [238, 132, 138], v / 100);
  return (
    <svg viewBox="0 0 64 56" aria-hidden="true">
      <polyline points="24,30 32,22 40,30" fill="none" stroke="#c9a28f" strokeWidth="4" strokeLinejoin="miter" /><line x1="32" y1="3" x2="32" y2="22" stroke="#c9a28f" strokeWidth="4" />
      {fan([17, 31], left, base, '#5b2a2c')}{fan([47, 31], flip(left), base, '#5b2a2c')}
      <g fill="#231c1b">{([[15, 30], [49, 34], [20, 41], [44, 25], [12, 43], [51, 45], [20, 23], [43, 42]] as Pt[]).slice(0, Math.round((100 - v) / 11)).map(spot)}</g>
    </svg>
  );
};
export const Liver = ({ v }: { v: number }) => (
  <svg viewBox="0 0 64 56" aria-hidden="true">{fan([32, 28], [[5, 24], [14, 13], [30, 9], [46, 11], [60, 21], [52, 31], [40, 36], [30, 46], [18, 48], [8, 40]], mix([126, 112, 62], [168, 58, 48], v / 100), '#4f1d18')}</svg>
);

/** The heart tires with smoke and with no rest: it is the lungs and the energy together. */
export const heartOf = (lungs: number, energy: number) => Math.round((lungs * 2 + energy) / 3);
export const Heart = ({ v }: { v: number }) => (
  <svg viewBox="0 0 64 56" aria-hidden="true">
    {fan([32, 30], [[32, 52], [5, 26], [7, 14], [17, 7], [27, 10], [32, 18], [37, 10], [47, 7], [57, 14], [59, 26]], mix([70, 58, 60], [226, 52, 84], v / 100), '#5b1a28')}
    <polyline points="8,31 21,31 25,24 31,36 36,27 40,31 56,31" fill="none" stroke="#fff" strokeWidth="2.200" strokeLinejoin="miter" opacity={0.85} />
  </svg>
);

export function Health({ body }: { body: Body }) {
  const all = overall(body), organ = (title: string, v: number, pic: React.ReactNode) => <div className="w-16 text-center" title={`${title}: ${word(v)}`}>{pic}<div className="text-xs font-extrabold leading-tight">{title}<br />{Math.round(v)}%</div></div>;
  return (
    <section className="panel health" aria-label="Здоров’я">
      <div className="flex justify-center gap-2">{organ('Легені', body.lungs, <Lungs v={body.lungs} />)}{organ('Печінка', body.liver, <Liver v={body.liver} />)}</div>
      <div className="mt-1.5 flex justify-between text-xs font-extrabold"><span>Здоров’я</span><span>{all}%</span></div>
      <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-cream-2" role="meter" aria-label="Загальне здоров’я" aria-valuenow={all} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full transition-[width]" style={{ width: `${all}%`, background: all > 60 ? '#3f9a45' : all > 30 ? '#e2a93b' : '#c8324f' }} /></div>
    </section>
  );
}

/** What the player can do with the cigarette in hand. */
export function SmokeBar({ cig, onPuff, onTap, onToss }: { cig: CigState; onPuff: () => void; onTap: () => void; onToss: () => void }) {
  const out = cig.left <= 0.01;
  return (
    <section className="panel smoke-bar" aria-label="Цигарка">
      <div className="cig" aria-hidden="true"><i /><b style={{ width: `${cig.left * 72}%` }} />{!out && <em />}<s style={{ width: `${cig.ash * 72}%` }} /></div>
      <div className="flex flex-wrap justify-center gap-2">
        <button className="btn btn-primary" disabled={cig.busy || out} onClick={onPuff}>{out ? 'Лишився фільтр' : 'Затягнутися'}</button>
        <button className="btn btn-ghost disabled:opacity-50" disabled={cig.busy || cig.ash < 0.02} onClick={onTap}>Струсити попіл</button>
        <button className="btn btn-ghost disabled:opacity-50" disabled={cig.busy} onClick={onToss}>Кинути бичок</button>
      </div>
    </section>
  );
}
