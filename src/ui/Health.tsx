import { overall, type Body } from '../game/body';

const mix = (from: number[], to: number[], k: number) => `rgb(${from.map((f, i) => Math.round(f + (to[i] - f) * k)).join(' ')})`;
const word = (v: number) => (v > 80 ? 'добре' : v > 50 ? 'терпимо' : v > 25 ? 'погано' : 'критично');
/**
 * Low-poly organs, in the flat faceted style of the 3D world: each is a few straight-edged facets in one colour, a light facet up
 * on the left and a dark one low on the right, with a dark outline. Healthy organs are pink and red; damaged ones turn grey and spotted.
 */
const LIGHT = 'rgb(255 255 255 / 0.28)', SHADE = 'rgb(0 0 0 / 0.16)';
const Facet = ({ d, fill }: { d: string; fill: string }) => <polygon points={d} fill={fill} />;

const LUNG_L = '27,16 20,10 13,13 8,24 5,38 7,49 14,52 22,48 27,40';
const LUNG_R = '37,16 44,10 51,13 56,24 59,38 57,49 50,52 42,48 37,40';
export const Lungs = ({ v }: { v: number }) => (
  <svg viewBox="0 0 64 56" aria-hidden="true">
    <path d="M32 3V20L25 27M32 20L39 27" fill="none" stroke="#c9a28f" strokeWidth="4" strokeLinejoin="bevel" />
    <g fill={mix([62, 54, 52], [238, 132, 138], v / 100)} stroke="#5b2a2c" strokeWidth="1.5" strokeLinejoin="bevel"><polygon points={LUNG_L} /><polygon points={LUNG_R} /></g>
    <Facet d="20,10 13,13 8,24 18,22" fill={LIGHT} /><Facet d="44,10 51,13 56,24 46,22" fill={LIGHT} />
    <Facet d="27,40 22,48 14,52 18,38" fill={SHADE} /><Facet d="37,40 42,48 50,52 57,49 50,38" fill={SHADE} />
    <g fill="#231c1b">{[[15, 30], [49, 34], [20, 41], [44, 25], [12, 43], [51, 45], [20, 23], [43, 42]].slice(0, Math.round((100 - v) / 11)).map(([x, y]) => <polygon key={x + y * 99} points={`${x - 3},${y} ${x},${y - 3} ${x + 3},${y} ${x},${y + 3}`} opacity={0.75} />)}</g>
  </svg>
);
export const Liver = ({ v }: { v: number }) => (
  <svg viewBox="0 0 64 56" aria-hidden="true">
    <polygon points="5,26 10,13 24,9 40,10 54,14 60,21 55,28 40,35 30,46 20,48 9,42" fill={mix([126, 112, 62], [168, 58, 48], v / 100)} stroke="#4f1d18" strokeWidth="1.5" strokeLinejoin="bevel" />
    <Facet d="10,13 24,9 40,10 34,20 14,22" fill={LIGHT} />
    <Facet d="55,28 40,35 30,46 34,30" fill={SHADE} />
    <polyline points="36,11 34,22 30,35" fill="none" stroke="#4f1d18" strokeWidth="1.5" opacity="0.6" />
  </svg>
);

/** The heart tires with smoke and with no rest: it is the lungs and the energy together. */
export const heartOf = (lungs: number, energy: number) => Math.round((lungs * 2 + energy) / 3);
export const Heart = ({ v }: { v: number }) => (
  <svg viewBox="0 0 64 56" aria-hidden="true">
    <polygon points="32,51 12,36 5,24 7,13 15,7 25,8 32,17 39,8 49,7 57,13 59,24 52,36" fill={mix([70, 58, 60], [226, 52, 84], v / 100)} stroke="#5b1a28" strokeWidth="1.5" strokeLinejoin="bevel" />
    <Facet d="7,13 15,7 25,8 20,20 9,24" fill={LIGHT} />
    <Facet d="32,51 52,36 59,24 44,34" fill={SHADE} />
    <polyline points="8,31 21,31 25,24 31,36 36,27 40,31 56,31" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="bevel" opacity={0.85} />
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
