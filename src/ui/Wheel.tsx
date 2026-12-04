import { useEffect, useState } from 'react';
import type { Menu } from '../scene/Engine';

const CUP = 'M6 4h12l-6 8zM12 12v7M8 20h8', NOTE = 'M9 18V5l10-2v13M9 18a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0zM19 16a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0z', BAG = 'M5 8h14l1 12H4zM9 8a3 3 0 0 1 6 0', DICE = 'M4 4h16v16H4zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01', HAND = 'M8 13V6a1.5 1.5 0 0 1 3 0V4.5a1.5 1.5 0 0 1 3 0V6a1.5 1.5 0 0 1 3 0v8c0 4-2 6.500-5 6.500S7 19 5 15.500c-.8-1.600 1.500-2.800 3-.5';
const MIC = 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0M12 17v4';
const ICONS: Record<string, string> = {
  order: CUP, treat: CUP, work: 'M5 8h14l-2 12H7zM9 8V4h6v4', wash: 'M3 12h18a9 7 0 0 1-18 0zM8 8V4M13 8V5', talk: 'M4 4h16v11h-8l-5 5v-5H4z', duel: 'M5 4l14 14M19 4L5 18M4 15l5 5M20 15l-5 5', wave: HAND, stroke: HAND,
  aura: 'M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z', mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6', mic: MIC, karaoke: MIC, dance: NOTE, music: NOTE, shop: BAG, medicine: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', atm: 'M3 6h18v12H3zM3 10h18',
  sit: 'M6 4v9h12V4M6 13v7M18 13v7', smoke: 'M3 15h14v4H3zM20 15v4M17 11c0-3-4-2-4-5M21 11c0-4-3-4-3-7', cheer: 'M12 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 5l5 7h6l5-7M9 12v8M15 12v8', ttt: 'M9 4v16M15 4v16M4 9h16M4 15h16', four: DICE, inventory: BAG, emote: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.500 10h.01M15.500 10h.01M8 14.500c1 2.500 7 2.500 8 0', laugh: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.500 10h.01M15.500 10h.01M7.500 14h9c0 4-9 4-9 0z', sad: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.500 10h.01M15.500 10h.01M8 17c1-2.500 7-2.500 8 0', clap: HAND, salute: HAND, bow: 'M12 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 9l5 5M12 9l-3 3v8M17 14v6', dice: DICE, ad: 'M3 9v6h4l9 5V4L7 9z',
};
const OUT = 150, IN = 54, at = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
/** One slice; a single action takes the whole ring. */
function slice(i: number, n: number): string {
  if (n === 1) return `M0 ${-OUT}A${OUT} ${OUT} 0 1 1 -.01 ${-OUT}ZM0 ${-IN}A${IN} ${IN} 0 1 0 .01 ${-IN}Z`;
  const w = (Math.PI * 2) / n, a = (i - 0.5) * w, b = a + w, big = n === 1 ? 1 : 0;
  return `M${at(a, OUT)}A${OUT} ${OUT} 0 ${big} 1 ${at(b, OUT)}L${at(b, IN)}A${IN} ${IN} 0 ${big} 0 ${at(a, IN)}Z`;
}
/** Words go on up to three lines, so that a slice stays readable. */
const lines = (t: string) => t.split(' ').reduce<string[]>((l, w) => (l.length && `${l.at(-1)} ${w}`.length < 12 ? [...l.slice(0, -1), `${l.at(-1)} ${w}`] : [...l, w]), []);

/** Action wheel: click a slice, or press its number. */
export function Wheel({ menu, onClose }: { menu: Menu; onClose: () => void }) {
  const [on, setOn] = useState(-1), n = menu.actions.length, half = Math.min(OUT + 8, innerWidth / 2 - 4), fit = (v: number, max: number) => Math.max(half, Math.min(max - half, v));
  const run = (id: string) => { onClose(); menu.run(id); };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input,textarea')) return;
      const a = menu.actions[Number(e.key) - 1];
      if (e.key === 'Escape') onClose(); else if (a) run(a[0]);
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  return (
    <svg className="action-wheel" role="menu" aria-label={menu.title} viewBox="-158 -158 316 316" style={{ left: fit(menu.x, innerWidth), top: fit(menu.y, innerHeight), width: half * 2 }}>
      {menu.actions.map(([id, label], i) => {
        const a = (i / n) * Math.PI * 2, r = n === 1 ? 102 : 104, text = lines(label), x = Math.sin(a) * r, y = -Math.cos(a) * r, top = y - (text.length * 13 + 24) / 2;
        return (
          <g key={id} role="menuitem" tabIndex={0} aria-label={label} data-on={on === i} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(-1)} onClick={() => run(id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(id); } }}>
            <path className="slice" fillRule="evenodd" d={slice(i, n)} />
            <path className="icon" transform={`translate(${x - 11} ${top}) scale(.92)`} d={ICONS[id] ?? ICONS.talk} />
            {text.map((t, k) => <text key={t + k} x={x} y={top + 37 + k * 13}>{t}</text>)}
          </g>
        );
      })}
      <g className="hub" role="menuitem" tabIndex={0} aria-label="Закрити" onClick={onClose} onKeyDown={(e) => e.key === 'Enter' && onClose()}>
        <circle r={IN - 5} />{lines(menu.title).slice(0, 3).map((t, k, l) => <text key={t + k} y={4 + (k - (l.length - 1) / 2) * 14} textLength={t.length > 12 ? 88 : undefined} lengthAdjust="spacingAndGlyphs">{t}</text>)}
      </g>
    </svg>
  );
}
