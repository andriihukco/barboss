import { useMemo, useRef, useState } from 'react';
import type { MapPin, PlayerMap } from '../models/playerMap';
import { CRIMEA, HUB_CRIMEA, HUB_MAINLAND, MAINLAND, MAP_H, MAP_W, project } from './ukraine';

const TONES = ['#efe9dd', '#e7dfd0', '#f4efe6', '#dfd6c4'];
const hash = (i: number) => ((i * 2654435761) >>> 0) % TONES.length;
/** Low-poly land: a ring of triangles between the outline and a pulled-in copy of it, then a fan from the middle. */
function facets(poly: [number, number][], hub: [number, number]): { d: string; fill: string }[] {
  const pts = poly.map(([lo, la]) => project(la, lo)), c = project(hub[1], hub[0]);
  const inner = pts.map(([x, y], i) => { const j = ((i * 7) % 5 - 2) * 3; return [c[0] + (x - c[0]) * 0.55 + j, c[1] + (y - c[1]) * 0.55 - j] as [number, number]; });
  const out: { d: string; fill: string }[] = [];
  const tri = (a: number[], b: number[], d: number[], k: number) => out.push({ d: `M${a[0].toFixed(0)} ${a[1].toFixed(0)}L${b[0].toFixed(0)} ${b[1].toFixed(0)}L${d[0].toFixed(0)} ${d[1].toFixed(0)}Z`, fill: TONES[hash(k)] });
  pts.forEach((p, i) => {
    const n = (i + 1) % pts.length;
    tri(p, pts[n], inner[i], i * 3); tri(pts[n], inner[n], inner[i], i * 3 + 1); tri(inner[i], inner[n], c, i * 3 + 2);
  });
  return out;
}
const OUTLINE = (poly: [number, number][]) => `M${poly.map(([lo, la]) => project(la, lo).map((v) => v.toFixed(0)).join(' ')).join('L')}Z`;

interface Bubble { x: number; y: number; n: number; name: string | null; items: number }
/** Nearby pins merge into one bubble; the closer in the map is, the smaller the merge radius, so zooming splits them. */
function cluster(raw: { x: number; y: number; n: number; name: string | null }[], radius: number): Bubble[] {
  const out: Bubble[] = [];
  for (const r of [...raw].sort((a, b) => b.n - a.n)) {
    const near = out.find((b) => Math.hypot(b.x - r.x, b.y - r.y) < radius);
    if (!near) { out.push({ ...r, items: 1 }); continue; }
    const t = near.n + r.n;
    near.x = (near.x * near.n + r.x * r.n) / t; near.y = (near.y * near.n + r.y * r.n) / t; near.n = t; near.items++; near.name = null;
  }
  return out;
}
const MAX_ZOOM = 6, ZOOM_ONE_BY_OBLAST = 2.2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * The low-poly map of where players are from. Whole oblasts at first; zooming in swaps them for settlements (from three people), and bubbles that
 * touch merge into one. Drag to move, plus and minus or a tap on a bubble to zoom. The list under the map says the same in words.
 */
export function UkraineMap({ data, mine = null, compact = false, zoom = 1, onRetry }: { data: PlayerMap | null | 'failed'; mine?: { lat: number; lon: number; name?: string } | null; compact?: boolean; /** Where it starts (stories); the map centres on `mine` when it has one. */ zoom?: number; onRetry?: () => void }) {
  const [view, setView] = useState(() => { const m = mine ? project(mine.lat, mine.lon) : null; return { z: zoom, cx: m ? m[0] : MAP_W / 2, cy: m ? m[1] : MAP_H / 2 }; });
  const drag = useRef<{ id: number; x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const box = useRef<SVGSVGElement>(null);
  const land = useMemo(() => [...facets(MAINLAND, HUB_MAINLAND), ...facets(CRIMEA, HUB_CRIMEA)], []);
  const ready = data && data !== 'failed' ? data : null;
  const w = MAP_W / view.z, h = MAP_H / view.z, x0 = clamp(view.cx - w / 2, 0, MAP_W - w), y0 = clamp(view.cy - h / 2, 0, MAP_H - h);
  const px = w / 360; // one screen pixel in map units, for a phone-wide map
  const bubbles = useMemo(() => {
    if (!ready) return [];
    const raw = view.z < ZOOM_ONE_BY_OBLAST
      ? ready.oblasts.map((o) => { const [x, y] = project(o.lat, o.lon); return { x, y, n: o.n, name: o.name }; })
      : [...ready.pins.map((p: MapPin) => { const [x, y] = project(p.lat, p.lon); return { x, y, n: p.n, name: p.name }; }),
        ...ready.oblasts.filter((o) => o.rest > 0).map((o) => { const [x, y] = project(o.lat, o.lon); return { x, y, n: o.rest, name: `${o.name}: решта` }; })];
    return cluster(raw, 26 * px);
  }, [ready, view.z, px]);

  const zoomTo = (z: number, cx = view.cx, cy = view.cy) => setView({ z: clamp(z, 1, MAX_ZOOM), cx, cy });
  const down = (e: React.PointerEvent) => { drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy, moved: false }; };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || d.id !== e.pointerId || !box.current) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) { d.moved = true; try { box.current.setPointerCapture(e.pointerId); } catch { /* the pointer is gone */ } }
    const k = w / box.current.clientWidth;
    setView((v) => ({ ...v, cx: d.cx - dx * k, cy: d.cy - dy * k }));
  };
  const up = () => { drag.current = null; };

  const me = mine ? project(mine.lat, mine.lon) : null;
  const list = ready ? ready.oblasts.slice(0, compact ? 3 : 8) : [];
  return (
    <figure className="grid gap-2" aria-label="Карта: звідки гравці">
      <div className="relative overflow-hidden rounded-card border border-wood/15 bg-cream2/60">
        <svg ref={box} viewBox={`${x0} ${y0} ${w} ${h}`} className={`block w-full touch-none select-none ${view.z > 1 ? 'cursor-grab' : ''}`} style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }} role="img" aria-label="Карта України з групами гравців"
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <g stroke="#cfc6b4" strokeWidth={0.6 * px} strokeLinejoin="round">{land.map((f, i) => <path key={i} d={f.d} fill={f.fill} />)}</g>
          <path d={OUTLINE(MAINLAND)} fill="none" stroke="#8f7f66" strokeWidth={1.6 * px} strokeLinejoin="round" />
          <path d={OUTLINE(CRIMEA)} fill="none" stroke="#8f7f66" strokeWidth={1.6 * px} strokeLinejoin="round" />
          {bubbles.map((b, i) => {
            const r = Math.min(30, 11 + 3.2 * Math.sqrt(b.n)) * px, zoomIn = () => zoomTo(view.z * 2, b.x, b.y);
            return (
              <g key={`${b.x.toFixed(0)}-${b.y.toFixed(0)}-${i}`} role="button" tabIndex={0} aria-label={`${b.name ?? 'Кілька місць'}: ${b.n}`} className="cursor-pointer outline-none [&:focus-visible>polygon]:stroke-cherry"
                onClick={() => { if (!drag.current?.moved) zoomIn(); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zoomIn(); } }}>
                <polygon points={[0, 1, 2, 3, 4, 5].map((k) => `${(b.x + Math.cos(k * Math.PI / 3 + 0.3) * r).toFixed(1)},${(b.y + Math.sin(k * Math.PI / 3 + 0.3) * r).toFixed(1)}`).join(' ')} fill="#b3123d" stroke="#faf8f5" strokeWidth={1.6 * px} strokeLinejoin="round" />
                <text x={b.x} y={b.y} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(14, 7 + r / px / 2.2) * px} fontWeight={800} fill="#faf8f5" pointerEvents="none">{b.n}</text>
                {b.name && b.items === 1 && view.z >= 2.5 && <text x={b.x} y={b.y + r + 11 * px} textAnchor="middle" fontSize={11 * px} fontWeight={800} fill="#1a1a1c" stroke="#faf8f5" strokeWidth={3 * px} paintOrder="stroke" pointerEvents="none">{b.name}</text>}
              </g>
            );
          })}
          {me && <g aria-label={mine?.name ? `Твоє місто: ${mine.name}` : 'Твоє місто'} pointerEvents="none">
            <circle cx={me[0]} cy={me[1]} r={9 * px} fill="none" stroke="#e2a93b" strokeWidth={3 * px} />
            <circle cx={me[0]} cy={me[1]} r={3 * px} fill="#e2a93b" />
          </g>}
        </svg>
        <div className="absolute right-2 top-2 grid gap-1.5">
          <button type="button" className="btn btn-ghost !min-h-11 !w-11 !px-0 text-xl" aria-label="Наблизити" disabled={view.z >= MAX_ZOOM} onClick={() => zoomTo(view.z * 1.6)}>+</button>
          <button type="button" className="btn btn-ghost !min-h-11 !w-11 !px-0 text-xl" aria-label="Віддалити" disabled={view.z <= 1} onClick={() => zoomTo(view.z / 1.6, view.z / 1.6 <= 1 ? MAP_W / 2 : view.cx, view.z / 1.6 <= 1 ? MAP_H / 2 : view.cy)}>−</button>
        </div>
        {!ready && <div className="absolute inset-0 grid place-items-center bg-cream/70 p-4 text-center text-sm font-bold" role={data === 'failed' ? 'alert' : 'status'}>
          {data === 'failed' ? <span className="grid justify-items-center gap-2">Карта не завантажилась.{onRetry && <button type="button" className="btn btn-ghost" onClick={onRetry}>Спробувати ще раз</button>}</span> : 'Завантажую карту'}
        </div>}
        {ready && !ready.oblasts.length && <div className="absolute inset-x-3 bottom-3 rounded-card bg-cream/90 p-2.5 text-center text-xs font-bold" role="status">Поки що замало гравців: місце з’явиться на карті, коли в ньому буде троє.</div>}
      </div>
      {ready && <figcaption className="grid gap-1 text-sm">
        <p className="font-bold">{ready.total ? `Гравців із відомим містом: ${ready.total}` : 'Ще ніхто не вказав місто.'}</p>
        {!!list.length && <ol className="grid gap-0.5 text-xs font-semibold text-wood/70">{list.map((o) => <li key={o.name} className="flex justify-between gap-3"><span>{o.name}</span><span className="font-extrabold text-wood">{o.n}</span></li>)}</ol>}
        <p className="text-[11px] font-semibold text-wood/55">Групи менші за трьох людей не показуємо.</p>
      </figcaption>}
    </figure>
  );
}
