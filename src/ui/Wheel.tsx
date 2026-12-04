import { useEffect, useState } from 'react';
import type { Menu } from '../scene/Engine';
import { polyArt, type PolyName } from './Icons';

<<<<<<< HEAD
/** One low-poly picture per action. Several actions may share one when they mean the same thing. */
const ICONS: Record<string, PolyName> = {
  order: 'glass', treat: 'treat', work: 'tray', wash: 'wash', water: 'water', talk: 'talk', duel: 'duel', games: 'games', aura: 'aura', mute: 'mute',
  wave: 'wave', stroke: 'stroke', clap: 'clap', salute: 'salute', bow: 'bow', cheer: 'cheer', dance: 'dance', laugh: 'laugh', sad: 'sad', emote: 'emote',
  facepalm: 'facepalm', shrug: 'shrug', think: 'think', mic: 'mic', karaoke: 'mic', music: 'note', dice: 'dice', four: 'four', ttt: 'ttt',
  shop: 'shop', inventory: 'bag', medicine: 'medicine', atm: 'atm', ad: 'megaphone', sit: 'sit', smoke: 'smoke', staff: 'staff', tidy: 'tidy',
=======
/** One drawing per action, so no two slices look alike. 24 by 24, drawn with a round stroke. */
const ICONS: Record<string, string> = {
  order: 'M5 4h14l-7 8zM12 12v7M8 20h8M15 3l3-2', treat: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9c-3 0-4-4-1-4 2 0 1 4 1 4zM12 9c3 0 4-4 1-4-2 0-1 4-1 4z',
  work: 'M8 3h8l-1 5H9zM7 8h10l-1 13H8zM10 12h4', wash: 'M3 12h18a9 7 0 0 1-18 0zM8 8V4M13 8V5', water: 'M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z',
  talk: 'M4 4h16v11h-8l-5 5v-5H4z', duel: 'M5 4l14 14M19 4L5 18M4 15l5 5M20 15l-5 5', games: 'M6 9h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5 2l-1-1H8l-1 1a3 3 0 0 1-5-2v-1a4 4 0 0 1 4-4zM8 12v3M6.500 13.500h3M15 12.500h.01M17 14.500h.01',
  aura: 'M12 3l2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.9z', mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6',
  wave: 'M8 13V6a1.500 1.500 0 0 1 3 0v5M11 5a1.500 1.500 0 0 1 3 0v6M14 7a1.500 1.500 0 0 1 3 0v7c0 4-2 6.500-5 6.500S7 19 5 15.500c-.8-1.600 1.500-2.800 3-.5M3 4l2 2M3 10H1',
  stroke: 'M7 8a1 1.400 0 1 0 .01 0M11 5a1 1.400 0 1 0 .01 0M15 5a1 1.400 0 1 0 .01 0M19 8a1 1.400 0 1 0 .01 0M12 20c-3 0-5-2-5-4s2-4 5-4 5 2 5 4-2 4-5 4z',
  clap: 'M8 13l-2-2a1.500 1.500 0 0 1 2-2l3 3M16 13l2-2a1.500 1.500 0 0 0-2-2l-3 3M8 13l4 6 4-6M12 3v3M5 5l1.500 1.500M19 5l-1.500 1.500',
  salute: 'M12 22v-5M8 22v-4a4 4 0 0 1 8 0v4M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM15 9l5-4M20 5l1 3',
  bow: 'M10 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM10 9c3 0 6 2 7 5M10 9l-2 11M13 15l2 5', cheer: 'M12 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 10v6M12 16l-3 5M12 16l3 5M4 5l5 6M20 5l-5 6',
  dance: 'M12 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 6v6l4 3M12 12l-4 4v5M7 7l5 2 5-3', laugh: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.500 10h.01M15.500 10h.01M7.500 14h9c0 4-9 4-9 0z',
  sad: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.500 10h.01M15.500 10h.01M8 17c1-2.500 7-2.500 8 0', emote: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.500 10h.01M15.500 10h.01M8 14.500c1 2.500 7 2.500 8 0',
  facepalm: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM6 10h8l3-4M9.500 15h5', shrug: 'M12 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 7v8M12 15l-2 6M12 15l2 6M3 9l4 3 5-3 5 3 4-3', think: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v2h6v-2a6 6 0 0 0-3-11z',
  mic: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v5H4zM17 14h3v5h-3zM20 19c0 2-3 3-6 3', karaoke: 'M9 5a3 3 0 0 1 6 0v4a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  music: 'M9 18V5l10-2v13M9 18a3 2.500 0 1 1-6 0 3 2.500 0 0 1 6 0zM19 16a3 2.500 0 1 1-6 0 3 2.500 0 0 1 6 0z', dice: 'M4 4h16v16H4zM8.500 8.500h.01M15.500 15.500h.01M12 12h.01', four: 'M4 4h16v16H4zM8 8h.01M12 8h.01M16 8h.01M8 12h.01M12 12h.01M8 16h.01M16 16h.01', ttt: 'M9 4v16M15 4v16M4 9h16M4 15h16',
  till: 'M4 11h16v9H4zM7 11V5h10v6M10 8h4M9 15.500h6',
  pool: 'M3 21L15 9M14 8l2 2M18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 16a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', hockey: 'M12 20a8 4 0 0 0 8-4v-3H4v3a8 4 0 0 0 8 4zM9 13V7a3 3 0 0 1 6 0v6', pinball: 'M4 20l7-3M20 20l-7-3M12 8a3 3 0 1 0 .01 0M6 4h.01M18 4h.01M12 14h.01',
  catch: 'M4 13h16l-2 7H6zM10 9a2 2 0 1 0 .01 0M12 7c1-3 3-4 5-4', snake: 'M4 18h10a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h9M18 6h.01',
  plan: 'M3 5h18v14H3zM3 12h7M10 5v4M10 15v4M15 12h6M15 12v3', shop: 'M5 8h14l1 12H4zM9 8a3 3 0 0 1 6 0', inventory: 'M8 7a4 4 0 0 1 8 0M6 7h12v13H6zM6 13h12M10 16h4', medicine: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', atm: 'M3 6h18v12H3zM3 10h18M7 15h4', ad: 'M3 10v4h3l7 4V6L6 10zM17 9a4 4 0 0 1 0 6',
  sit: 'M8 3h8v9H8zM5 12h14v4H5zM7 16v5M17 16v5', smoke: 'M3 15h14v4H3zM20 15v4M17 11c0-3-4-2-4-5M21 11c0-4-3-4-3-7', staff: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3M12 15v2', tidy: 'M4 11a8 8 0 1 1 2 6M4 5v6h6',
>>>>>>> c206ea52dc9f96bc5ab8cb0aaa7242642ae40a89
};
const FALLBACK = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5M12 16h.01';
const OUT = 150, IN = 54, at = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
<<<<<<< HEAD
/** One slice of a ring cut into `n` equal parts, drawn as two flat facets with a straight outline; the first is at the top. */
function slice(i: number, n: number): [string, string] {
  const w = (Math.PI * 2) / n, a = (i - 0.5) * w + 0.012, b = a + w - 0.024, m = (a + b) / 2;
  return [`${at(a, OUT)} ${at(m, OUT)} ${at(m, IN)} ${at(a, IN)}`, `${at(m, OUT)} ${at(b, OUT)} ${at(b, IN)} ${at(m, IN)}`];
=======
/** One slice of a ring cut into `n` equal parts; the first is at the top. */
function slice(i: number, n: number): string {
  const w = (Math.PI * 2) / n, a = (i - 0.5) * w + 0.012, b = a + w - 0.024;
  return `M${at(a, OUT)}A${OUT} ${OUT} 0 0 1 ${at(b, OUT)}L${at(b, IN)}A${IN} ${IN} 0 0 0 ${at(a, IN)}Z`;
>>>>>>> c206ea52dc9f96bc5ab8cb0aaa7242642ae40a89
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
<<<<<<< HEAD
        if (!act) return <g key={`empty${i}`} className="off" data-off="true" aria-hidden="true"><polygon className="slice fa" points={slice(i, slots)[0]} /><polygon className="slice fb" points={slice(i, slots)[1]} /><circle cx={x} cy={y} r="3" /></g>;
        const [id, text] = act, rows = lines(text), top = y - (rows.length * 13 + 36) / 2;
        return (
          <g key={id} role="menuitem" tabIndex={0} aria-label={text} data-on={on === i} onClick={() => run(id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(id); } }} onFocus={() => setOn(i)}>
            <polygon className="slice fa" points={slice(i, slots)[0]} /><polygon className="slice fb" points={slice(i, slots)[1]} />
            <g className="pic" transform={`translate(${x - 19} ${top - 4}) scale(.8)`}>{polyArt(ICONS[id] ?? 'aura')}</g>
            {rows.map((t, k) => <text key={t + k} x={x} y={top + 48 + k * 13}>{t}</text>)}
=======
        if (!act) return <g key={`empty${i}`} className="off" data-off="true" aria-hidden="true"><path className="slice" d={slice(i, slots)} /><circle cx={x} cy={y} r="3" /></g>;
        const [id, text] = act, rows = lines(text), top = y - (rows.length * 13 + 24) / 2;
        return (
          <g key={id} role="menuitem" tabIndex={0} aria-label={text} data-on={on === i} onClick={() => run(id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(id); } }} onFocus={() => setOn(i)}>
            <path className="slice" d={slice(i, slots)} />
            <path className="icon" transform={`translate(${x - 11} ${top}) scale(.92)`} d={ICONS[id] ?? FALLBACK} />
            {rows.map((t, k) => <text key={t + k} x={x} y={top + 37 + k * 13}>{t}</text>)}
>>>>>>> c206ea52dc9f96bc5ab8cb0aaa7242642ae40a89
          </g>
        );
      })}
      <g className="hub" role="menuitem" tabIndex={0} aria-label="Закрити" onClick={onClose} onKeyDown={(e) => e.key === 'Enter' && onClose()}>
<<<<<<< HEAD
        <polygon points={HUB} />{lines(label).slice(0, 3).map((t, k, l) => <text key={t + k} y={4 + (k - (l.length - 1) / 2) * 14} textLength={t.length > 12 ? 88 : undefined} lengthAdjust="spacingAndGlyphs">{t}</text>)}
=======
        <circle r={IN - 5} />{lines(label).slice(0, 3).map((t, k, l) => <text key={t + k} y={4 + (k - (l.length - 1) / 2) * 14} textLength={t.length > 12 ? 88 : undefined} lengthAdjust="spacingAndGlyphs">{t}</text>)}
>>>>>>> c206ea52dc9f96bc5ab8cb0aaa7242642ae40a89
      </g>
    </svg>
  );
}
