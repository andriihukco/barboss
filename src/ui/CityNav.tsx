import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as Press } from 'react';
import { along, decodeCityMap, far, type At } from '../game/cityMap';
import type { RideView } from '../scene/CityRide';
import { arrow, drawMap, prepareMap, toScreen, type MapArt, type MapView } from './cityMapDraw';
import { cityMap as ink, color, font, glass, layer, radius, space, TOUCH } from './tokens';

/** What the map is doing; `art` is there once it is loaded. */
export type MapState = { art: MapArt | null; status: 'loading' | 'ready' | 'error' };
export interface Nav { map: MapState; goal: At | null; route: At[] | null; left: number; set(at: At | null): void; retry(): void }

let kept: Promise<MapArt> | null = null;
const loadMap = (): Promise<MapArt> => (kept ??= fetch('/api/osm/map').then(async (r) => { if (!r.ok) throw new Error(`map ${r.status}`); return prepareMap(decodeCityMap(await r.arrayBuffer())); }).catch((e) => { kept = null; throw e; }));

/** How near the goal counts as there, and how far from the line it is drawn anew, in metres. */
const THERE = 22, LOST = 35;

/** The map, the place the player set on it and the way there, which is drawn anew when they ride another way. */
export function useCityNav(ride: () => RideView | null, onGoal: (at: At | null) => void, onArrive: () => void): Nav {
  const [map, setMap] = useState<MapState>({ art: null, status: 'loading' }), [goal, setGoal] = useState<At | null>(null), [route, setRoute] = useState<At[] | null>(null), [left, setLeft] = useState(0);
  const live = useRef({ ride, onGoal, onArrive }); live.current = { ride, onGoal, onArrive };
  const retry = useCallback(() => { setMap({ art: null, status: 'loading' }); loadMap().then((art) => setMap({ art, status: 'ready' }), () => setMap({ art: null, status: 'error' })); }, []);
  useEffect(retry, [retry]);
  const set = useCallback((at: At | null) => {
    const me = live.current.ride(), way = at && me && map.art ? map.art.streets().route(me, at) : null, end = way?.at(-1) ?? null;
    setRoute(way); setGoal(end); if (way && me) setLeft(along(way, me).left); live.current.onGoal(end);
  }, [map.art]);
  useEffect(() => {
    if (!goal || !route || !map.art) return;
    const streets = map.art.streets(), id = setInterval(() => {
      const me = live.current.ride(); if (!me) return;
      if (Math.hypot(me.x - goal.x, me.z - goal.z) < THERE) { setGoal(null); setRoute(null); live.current.onGoal(null); live.current.onArrive(); return; }
      const on = along(route, me); setLeft(on.left + (on.off > LOST ? on.off : 0));
      if (on.off > LOST) { const way = streets.route(me, goal); if (way && way.length > 1) setRoute(way); }
    }, 700);
    return () => clearInterval(id);
  }, [goal, route, map.art]);
  return { map, goal, route, left, set, retry };
}

const SIDES = [['Пн', 0], ['Сх', 90], ['Пд', 180], ['Зх', 270]] as const;
const round: CSSProperties = { borderRadius: radius.round, overflow: 'hidden' };
const dprOf = () => Math.min(2, window.devicePixelRatio || 1);

/** The round map that turns with the rider, with the sides of the world on its rim. A press opens the whole city. */
export function MiniMap({ ride, nav, size, coinsNear, onOpen }: { ride: () => RideView | null; nav: Nav; size: number; /** The coins to show as gold dots. */ coinsNear?: (reach: number) => readonly At[]; onOpen: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), rim = useRef<HTMLDivElement>(null), live = useRef({ ride, nav, coinsNear }); live.current = { ride, nav, coinsNear };
  useEffect(() => {
    const c = canvas.current!, x = c.getContext('2d')!, dpr = dprOf(); c.width = c.height = Math.round(size * dpr);
    let id = 0, last = 0, reach = 130;
    const frame = (t: number) => {
      id = requestAnimationFrame(frame); if (t - last < 30) return; last = t;
      const { ride: r, nav: n } = live.current, me = r(); if (!me) return;
      // The faster, the more of the road ahead is on the map.
      reach += (130 + Math.min(170, Math.abs(me.speed) * 4) - reach) * 0.06;
      const turn = me.yaw + Math.PI, mid = [c.width / 2, c.height * 0.62] as const, v: MapView = { at: me, mid, scale: (size * dpr) / 2 / reach, turn };
      drawMap(x, n.map.art, v, n.route, null, dpr);
      const gold = live.current.coinsNear?.(reach * 1.3) ?? []; x.fillStyle = color.gold; x.beginPath();
      for (const g of gold) { const [cx, cy] = toScreen(v, g); x.moveTo(cx + 1.7 * dpr, cy); x.arc(cx, cy, 1.7 * dpr, 0, 7); }
      x.fill(); arrow(x, ...mid, 0, dpr);
      if (n.goal) {
        // A goal beyond the edge waits on the rim, on its side.
        const [gx, gy] = toScreen(v, n.goal), cx = c.width / 2, d = Math.hypot(gx - cx, gy - cx), k = Math.min(1, (cx - 9 * dpr) / (d || 1));
        x.beginPath(); x.arc(cx + (gx - cx) * k, cx + (gy - cx) * k, 6 * dpr, 0, 7); x.fillStyle = ink.route; x.strokeStyle = ink.land; x.lineWidth = 2 * dpr; x.fill(); x.stroke();
      }
      if (rim.current) rim.current.style.transform = `rotate(${turn}rad)`;
      for (const s of rim.current?.children ?? []) (s.firstElementChild as HTMLElement).style.transform = `rotate(${-turn - (Number((s as HTMLElement).dataset.deg) * Math.PI) / 180}rad)`;
    };
    id = requestAnimationFrame(frame); return () => cancelAnimationFrame(id);
  }, [size]);
  const { map, goal, left } = nav;
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: space.xs, fontFamily: font.family }}>
      <button type="button" className="pointer-events-auto hover:brightness-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-transform" onClick={map.status === 'error' ? nav.retry : onOpen} aria-label={map.status === 'error' ? 'Завантажити карту ще раз' : 'Відкрити карту міста'}
        style={{ position: 'relative', width: size, height: size, padding: 0, border: `3px solid ${color.cream}`, background: ink.land, boxShadow: glass.bar.boxShadow, cursor: 'pointer', borderRadius: radius.round }}>
        <canvas ref={canvas} aria-hidden style={{ ...round, position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
        {map.status !== 'ready' && <span role="status" style={{ position: 'absolute', left: 8, right: 8, top: '24%', color: '#fff', fontSize: font.size.caption, fontWeight: font.weight.strong, lineHeight: 1.2 }}>{map.status === 'error' ? 'Карти немає. Повторити' : 'Вантажимо карту'}</span>}
        <div ref={rim} aria-hidden style={{ position: 'absolute', inset: -3 }}>
          {SIDES.map(([name, deg]) => (
            <span key={name} data-deg={deg} style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, transform: `rotate(${deg}deg) translateY(${-size / 2 + 2}px)` }}>
              <b style={{ position: 'absolute', left: -11, top: -9, width: 22, height: 18, lineHeight: '18px', textAlign: 'center', borderRadius: radius.round, fontSize: 11, fontWeight: font.weight.heavy, background: deg === 0 ? color.cherry : color.cream, color: deg === 0 ? '#fff' : color.wood }}>{name}</b>
            </span>
          ))}
        </div>
      </button>
      {goal && <span style={{ ...glass.chip, borderRadius: radius.round, padding: `2px ${space.md}px`, fontSize: font.size.small, fontWeight: font.weight.strong, fontVariantNumeric: 'tabular-nums', marginTop: space.xs }} aria-label={`До точки ${far(left)}`}>{far(left)}</span>}
    </div>
  );
}

const key: CSSProperties = { ...glass.bar, minWidth: TOUCH, minHeight: TOUCH, borderRadius: radius.control, fontFamily: font.family, fontSize: font.size.small, fontWeight: font.weight.strong, cursor: 'pointer', padding: `0 ${space.lg}px` };
const KEY = 'hover:brightness-125 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const ZOOM = { min: 0.08, max: 2.4 };

/** The whole city, north up: drag, zoom, and a press sets the place to ride to. */
export function BigMap({ ride, nav, onClose }: { ride: () => RideView | null; nav: Nav; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), view = useRef<{ at: At; zoom: number } | null>(null), fingers = useRef(new Map<number, { x: number; y: number }>()), moved = useRef(0), live = useRef({ ride, nav, onClose }); live.current = { ride, nav, onClose };
  const asView = (): MapView => { const c = canvas.current!, v = view.current!; return { at: v.at, mid: [c.width / 2, c.height / 2], scale: v.zoom * dprOf(), turn: 0 }; };
  useEffect(() => {
    const c = canvas.current!, x = c.getContext('2d')!, dpr = dprOf(), me0 = live.current.ride(); let id = 0, last = '';
    view.current ??= { at: me0 ? { x: me0.x, z: me0.z } : { x: 0, z: 0 }, zoom: 0.45 };
    const frame = () => {
      id = requestAnimationFrame(frame);
      const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr), me = live.current.ride(), n = live.current.nav, v = view.current!;
      const now = [w, h, v.at.x, v.at.z, v.zoom, me?.x.toFixed(1), me?.z.toFixed(1), me?.yaw.toFixed(2), n.route?.length, n.goal?.x, n.map.status].join(); if (now === last) return; last = now;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const m = asView(); drawMap(x, n.map.art, m, n.route, n.goal, dpr); if (me) arrow(x, ...toScreen(m, me), Math.PI - me.yaw, dpr);
    };
    frame(); box.current!.focus();
    // The net of streets takes a moment to build: better now, while the map is open, than at the first press.
    const ready = setTimeout(() => live.current.nav.map.art?.streets(), 60);
    return () => { cancelAnimationFrame(id); clearTimeout(ready); };
  }, [nav.map.art]);
  const zoom = (k: number) => { const v = view.current!; v.zoom = Math.max(ZOOM.min, Math.min(ZOOM.max, v.zoom * k)); };
  useEffect(() => { const c = canvas.current!, f = (e: WheelEvent) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0015)); }; c.addEventListener('wheel', f, { passive: false }); return () => c.removeEventListener('wheel', f); }, []);
  const down = (e: Press) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved.current = fingers.current.size > 1 ? 99 : 0; };
  const move = (e: Press) => {
    const p = fingers.current.get(e.pointerId), v = view.current!; if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; moved.current += Math.abs(dx) + Math.abs(dy);
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other) zoom(Math.hypot(e.clientX - other.x, e.clientY - other.y) / Math.max(1, Math.hypot(p.x - other.x, p.y - other.y)));
    const lim = (n: number) => Math.max(-2000, Math.min(2000, n)), part = other ? 0.5 : 1; v.at = { x: lim(v.at.x - (dx * part) / v.zoom), z: lim(v.at.z - (dy * part) / v.zoom) };
    p.x = e.clientX; p.y = e.clientY;
  };
  const up = (e: Press) => {
    if (!fingers.current.delete(e.pointerId) || moved.current > 9) return;
    const b = canvas.current!.getBoundingClientRect(), v = view.current!; nav.set({ x: v.at.x + (e.clientX - b.left - b.width / 2) / v.zoom, z: v.at.z + (e.clientY - b.top - b.height / 2) / v.zoom });
  };
  const onKey = (e: React.KeyboardEvent) => {
    const v = view.current!, step = 60 / v.zoom, go: Record<string, [number, number]> = { ArrowUp: [0, -step], ArrowDown: [0, step], ArrowLeft: [-step, 0], ArrowRight: [step, 0] };
    if (e.key === 'Escape' || e.code === 'KeyM') { e.preventDefault(); e.stopPropagation(); onClose(); }
    else if (go[e.key]) { e.preventDefault(); v.at = { x: v.at.x + go[e.key][0], z: v.at.z + go[e.key][1] }; moved.current = 99; }
    else if (e.key === '+' || e.key === '=') zoom(1.3); else if (e.key === '-') zoom(1 / 1.3);
    // The keyboard's press sets the middle of the map.
    else if (e.key === 'Enter' && e.target === box.current) nav.set(v.at);
  };
  const { map, goal, left } = nav, edge = (side: string) => `max(${space.lg}px, env(safe-area-inset-${side}))`;
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label="Карта міста. Стрілки рухають карту, Enter ставить точку посередині" tabIndex={-1} onKeyDown={onKey} className="pointer-events-auto" style={{ position: 'absolute', inset: 0, zIndex: layer.modal, background: ink.land, fontFamily: font.family, color: '#fff', outline: 'none' }}>
      <canvas ref={canvas} aria-hidden onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => fingers.current.delete(e.pointerId)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none', cursor: 'crosshair' }} />
      <button type="button" className={KEY} style={{ ...key, position: 'absolute', top: edge('top'), right: edge('right') }} onClick={onClose}>Закрити</button>
      <div style={{ position: 'absolute', right: edge('right'), top: '50%', transform: 'translateY(-50%)', display: 'grid', gap: space.sm }}>
        <button type="button" className={KEY} style={{ ...key, padding: 0, fontSize: font.size.title }} aria-label="Наблизити" onClick={() => zoom(1.5)}>+</button>
        <button type="button" className={KEY} style={{ ...key, padding: 0, fontSize: font.size.title }} aria-label="Віддалити" onClick={() => zoom(1 / 1.5)}>−</button>
        <button type="button" className={KEY} style={{ ...key, padding: 0 }} aria-label="Показати, де я" onClick={() => { const me = ride(); if (me && view.current) view.current = { at: { x: me.x, z: me.z }, zoom: Math.max(0.45, view.current.zoom) }; }}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden style={{ margin: 'auto' }}><path d="M12 3l7 18-7-4.5L5 21z" fill="currentColor" /></svg></button>
      </div>
      <div style={{ position: 'absolute', left: edge('left'), right: edge('right'), bottom: edge('bottom'), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: space.sm, pointerEvents: 'none' }}>
        <div role="status" style={{ ...glass.bar, borderRadius: radius.card, padding: `${space.sm}px ${space.lg}px`, display: 'flex', alignItems: 'center', gap: space.md, minHeight: TOUCH, fontSize: font.size.body, pointerEvents: 'auto' }}>
          {map.status === 'loading' ? 'Вантажимо карту…' : map.status === 'error' ? <>Карта не завантажилась <button type="button" className={KEY} style={{ ...key, background: color.cherry }} onClick={nav.retry}>Повторити</button></> : goal ? <><span>До точки <b style={{ fontVariantNumeric: 'tabular-nums' }}>{far(left)}</b></span><button type="button" className={KEY} style={key} onClick={() => nav.set(null)}>Прибрати</button><button type="button" className={KEY} style={{ ...key, background: color.cherry }} onClick={onClose}>Їхати</button></> : 'Натисни на карту, щоб прокласти шлях'}
        </div>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" style={{ color: '#fff', fontSize: font.size.caption, pointerEvents: 'auto', textDecoration: 'none' }}>© OpenStreetMap contributors</a>
      </div>
    </div>
  );
}
