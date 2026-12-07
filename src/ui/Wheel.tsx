import { useEffect, useState } from 'react';
import type { Menu } from '../scene/Engine';
import { polyArt, type PolyName } from './Icons';

/** One low-poly picture per action. Several actions may share one when they mean the same thing. */
const ICONS: Record<string, PolyName> = {
  order: 'glass', treat: 'treat', work: 'tray', wash: 'wash', water: 'water', talk: 'talk', duel: 'duel', games: 'games', tablegames: 'games', aura: 'aura', mute: 'mute', profile: 'person',
  wave: 'wave', stroke: 'stroke', clap: 'clap', salute: 'salute', bow: 'bow', cheer: 'cheer', dance: 'dance', laugh: 'laugh', sad: 'sad', emote: 'emote',
  facepalm: 'facepalm', shrug: 'shrug', think: 'think', mic: 'mic', karaoke: 'mic', music: 'note', dice: 'dice', four: 'four', ttt: 'ttt',
  shop: 'shop', inventory: 'bag', medicine: 'medicine', petfood: 'shop', feed: 'treat', atm: 'atm', ad: 'megaphone', sit: 'sit', smoke: 'smoke', staff: 'staff', tidy: 'tidy',
};
const OUT = 150, IN = 54, at = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
/** One slice of a ring cut into `n` equal parts, drawn as two flat facets with a straight outline; the first is at the top. */
function slice(i: number, n: number): [string, string] {
  const w = (Math.PI * 2) / n, a = (i - 0.5) * w + 0.012, b = a + w - 0.024, m = (a + b) / 2;
  return [`${at(a, OUT)} ${at(m, OUT)} ${at(m, IN)} ${at(a, IN)}`, `${at(m, OUT)} ${at(b, OUT)} ${at(b, IN)} ${at(m, IN)}`];
}
const HUB = Array.from({ length: 8 }, (_, k) => at((k / 8) * Math.PI * 2 + Math.PI / 8, IN - 5)).join(' ');
/** Words go on up to three lines, so that a slice stays readable. */
const lines = (t: string) => t.split(' ').reduce<string[]>((l, w) => (l.length && `${l.at(-1)} ${w}`.length < 12 ? [...l.slice(0, -1), `${l.at(-1)} ${w}`] : [...l, w]), []);

/**
 * Action wheel. The ring always has six or eight slots; the actions fill them clockwise from the top and the rest stay empty and dead.
 * The first action is chosen from the start (so a lone one is ready at once): move the pointer towards a slice, press Enter or its number, or click.
 */
export function Wheel({ menu, onClose }: { menu: Menu; onClose: () => void }) {
  const n = menu.actions.length, slots = n <= 6 ? 6 : 8, [on, setOn] = useState(0), half = Math.min(OUT + 8, innerWidth / 2 - 4), fit = (v: number, max: number) => Math.max(half, Math.min(max - half, v));
  const run = (id: string) => { onClose(); menu.run(id); };
  const step = (d: number) => setOn((i) => (i + d + n) % n);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input,textarea')) return;
      const a = menu.actions[Number(e.key) - 1];
      if (e.key === 'Escape') onClose(); else if (a) run(a[0]);
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(menu.actions[on][0]); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  // The pointer chooses by direction, like a game wheel: no need to aim at the slice itself.
  const aim = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * 0.12) return;
    const slot = Math.round((((Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2)) * slots) % slots;
    if (slot < n) setOn(slot);
  };
  const label = menu.actions[on][1];
  return (
    <svg className="action-wheel" role="menu" aria-label={menu.title} viewBox="-158 -158 316 316" style={{ left: fit(menu.x, innerWidth), top: fit(menu.y, innerHeight), width: half * 2 }} onPointerMove={aim}>
      {Array.from({ length: slots }, (_, i) => {
        const a = (i / slots) * Math.PI * 2, r = 104, x = Math.sin(a) * r, y = -Math.cos(a) * r, act = menu.actions[i];
        if (!act) return <g key={`empty${i}`} className="off" data-off="true" aria-hidden="true"><polygon className="slice fa" points={slice(i, slots)[0]} /><polygon className="slice fb" points={slice(i, slots)[1]} /><circle cx={x} cy={y} r="3" /></g>;
        const [id, text] = act, rows = lines(text), top = y - (rows.length * 13 + 36) / 2;
        return (
          <g key={id} role="menuitem" tabIndex={0} aria-label={text} data-on={on === i} onClick={() => run(id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(id); } }} onFocus={() => setOn(i)}>
            <polygon className="slice fa" points={slice(i, slots)[0]} /><polygon className="slice fb" points={slice(i, slots)[1]} />
            <g className="pic" transform={`translate(${x - 19} ${top - 4}) scale(.8)`}>{polyArt(ICONS[id] ?? 'aura')}</g>
            {rows.map((t, k) => <text key={t + k} x={x} y={top + 48 + k * 13}>{t}</text>)}
          </g>
        );
      })}
      <g className="hub" role="menuitem" tabIndex={0} aria-label="Закрити" onClick={onClose} onKeyDown={(e) => e.key === 'Enter' && onClose()}>
        <polygon points={HUB} />{lines(label).slice(0, 3).map((t, k, l) => <text key={t + k} y={4 + (k - (l.length - 1) / 2) * 14} textLength={t.length > 12 ? 88 : undefined} lengthAdjust="spacingAndGlyphs">{t}</text>)}
      </g>
    </svg>
  );
}
