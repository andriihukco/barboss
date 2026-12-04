import { overall, type Body } from '../game/body';
import type { CigState } from '../scene/cigarette';

const mix = (from: number[], to: number[], k: number) => `rgb(${from.map((f, i) => Math.round(f + (to[i] - f) * k)).join(' ')})`;
const word = (v: number) => (v > 80 ? 'добре' : v > 50 ? 'терпимо' : v > 25 ? 'погано' : 'критично');
/** Healthy organs are pink and red; damaged ones turn grey and spotted. */
export const Lungs = ({ v }: { v: number }) => (
  <svg viewBox="0 0 64 56" aria-hidden="true">
    <path d="M32 4v18M32 22l-8 8M32 22l8 8" fill="none" stroke="#c9a28f" strokeWidth="4" strokeLinecap="round" />
    <g fill={mix([62, 54, 52], [238, 132, 138], v / 100)} stroke="#5b2a2c" strokeWidth="1.500"><path d="M27 18c-3-9-11-9-16 3C6 32 4 44 8 50c4 4 14 0 18-4 3-4 2-18 1-28z" /><path d="M37 18c3-9 11-9 16 3 5 11 7 23 3 29-4 4-14 0-18-4-3-4-2-18-1-28z" /></g>
    <g fill="#231c1b">{[[15, 30], [49, 34], [20, 41], [44, 25], [12, 43], [51, 45], [20, 23], [43, 42]].slice(0, Math.round((100 - v) / 11)).map(([x, y]) => <circle key={x + y * 99} cx={x} cy={y} r={2.8} opacity={0.75} />)}</g>
  </svg>
);
export const Liver = ({ v }: { v: number }) => (
  <svg viewBox="0 0 64 56" aria-hidden="true"><path d="M5 24C8 10 26 8 40 10c12 2 20 6 20 12 0 7-12 9-20 13-7 4-9 13-19 13C9 48 3 36 5 24z" fill={mix([126, 112, 62], [168, 58, 48], v / 100)} stroke="#4f1d18" strokeWidth="1.500" /><path d="M36 11c1 8 0 15-5 24" fill="none" stroke="#4f1d18" strokeWidth="1.500" opacity="0.6" /></svg>
);

/** The heart tires with smoke and with no rest: it is the lungs and the energy together. */
export const heartOf = (lungs: number, energy: number) => Math.round((lungs * 2 + energy) / 3);
export const Heart = ({ v }: { v: number }) => (
  <svg viewBox="0 0 64 56" aria-hidden="true">
    <path d="M32 50C10 36 4 26 6 17 8 8 18 5 25 10c3 2 5 5 7 8 2-3 4-6 7-8 7-5 17-2 19 7 2 9-4 19-26 33z" fill={mix([70, 58, 60], [226, 52, 84], v / 100)} stroke="#5b1a28" strokeWidth="1.500" />
    <path d="M16 18c1-4 5-6 8-4" fill="none" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" opacity={0.55} />
    <path d="M8 31h13l4-7 6 12 5-9 4 4h16" fill="none" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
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
