import { useEffect, useMemo, useRef, useState } from 'react';
import { B, L, POCKETS, R, aim, canPlace, rack, step, strike, trace, type Ball, type PoolState, type Shot, type Trace } from '../game/pool';
import { paintBall, roll, still, type Turn } from './ball';
import { disc, painted, useTable, wood } from './canvas';
import { clack } from './sound';

const EDGE = 13, W = L + EDGE * 2, H = B + EDGE * 2;
function table(c: CanvasRenderingContext2D, k: number): void {
  wood(c, W, H, 11, '#4a1f10', '#8a4522');
  c.strokeStyle = 'rgba(255,220,170,.28)'; c.lineWidth = 0.7; c.beginPath(); c.roundRect(1, 1, W - 2, H - 2, 10); c.stroke();
  for (let i = 1; i < 8; i++) if (i !== 4) for (const y of [4.6, H - 4.6]) disc(c, EDGE + (L * i) / 8, y, 0.85, '#f3e6c8');
  for (let i = 1; i < 4; i++) for (const x of [4.6, W - 4.6]) disc(c, x, EDGE + (B * i) / 4, 0.85, '#f3e6c8');
  c.translate(EDGE, EDGE);
  // Cushions, then the cloth inside them.
  c.fillStyle = '#0c5a3e'; c.fillRect(-4.4, -4.4, L + 8.8, B + 8.8);
  const g = c.createRadialGradient(L / 2, B * 0.45, 12, L / 2, B / 2, L * 0.6); g.addColorStop(0, '#22a06d'); g.addColorStop(0.65, '#168056'); g.addColorStop(1, '#0c5a3e');
  c.fillStyle = g; c.fillRect(0, 0, L, B);
  for (let i = 0; i < 5200; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,20,10,.06)'; c.fillRect(Math.random() * L, Math.random() * B, 0.8, 0.25); }
  c.strokeStyle = 'rgba(0,15,10,.4)'; c.lineWidth = 1.6; c.strokeRect(0.4, 0.4, L - 0.8, B - 0.8);
  c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(L / 4, 0); c.lineTo(L / 4, B); c.stroke(); disc(c, L * 0.72, B / 2, 0.8, 'rgba(255,255,255,.4)');
  for (const [x, y, r] of POCKETS) { disc(c, x, y, r + 1.5, '#b88a4a'); disc(c, x, y, r + 0.7, '#2a1712'); const p = c.createRadialGradient(x, y, 0, x, y, r); p.addColorStop(0, '#000'); p.addColorStop(1, '#141010'); disc(c, x, y, r, p); }
  void k;
}

/** The racked table as one still picture, for the launcher. */
export const poolStill = Object.assign((c: CanvasRenderingContext2D, k: number) => {
  table(c, k); c.translate(EDGE, EDGE);
  for (const b of rack().balls) {
    const el = document.createElement('canvas');
    paintBall(el, Math.max(6, Math.round(R * 2 * k)), b.n, still(b.n), -0.38, -0.42);
    c.drawImage(el, b.x - R, b.y - R, R * 2, R * 2);
  }
}, { size: { w: W, h: H } });

/**
 * The billiards table. Drag on the cloth to aim, pull the cue beside the table and let go to shoot.
 * `film` is a shot to show before the table looks like `state`.
 */
export function Pool({ state, mine, film, onShot, onRest }: { state: PoolState; mine: boolean; film?: { n: number; shot: Shot; before: PoolState } | null; onShot: (s: Shot) => void; onRest?: () => void }) {
  const balls = useRef<Ball[]>(state.balls.map((b) => ({ ...b }))), rolling = useRef<Trace | null>(null), due = useRef(0), shown = useRef(film?.n ?? 0), [moving, setMoving] = useState(false), [pull, setPull] = useState(0);
  const way = useRef<[number, number]>([1, 0]), place = useRef<[number, number] | null>(null), drag = useRef<'aim' | 'ball' | null>(null), grab = useRef<number | null>(null), hit = useRef(0), last = useRef(performance.now());
  const turns = useRef(new Map<number, Turn>()), pics = useRef(new Map<number, { el: HTMLCanvasElement; key: string }>()), rest = useRef(onRest); rest.current = onRest;
  const ground = useMemo(() => painted(W, H, table), []), can = mine && !moving && state.winner === null, cue = () => place.current ?? [balls.current[0].x, balls.current[0].y];

  useEffect(() => {
    if (film && film.n !== shown.current) {
      shown.current = film.n;
      const b = strike(film.before, film.shot);
      if (b) { balls.current = b; rolling.current = trace(); due.current = 0; hit.current = 0.16; place.current = null; clack(film.shot.power, 480); return setMoving(true); }
    }
    if (!rolling.current) { balls.current = state.balls.map((b) => ({ ...b })); place.current = null; }
  }, [film, state]);

  const { ref, at } = useTable(W, H, { turn: true }, (c, v) => {
    // Balls roll in real time even when the picture is slow, so the film ends together with the server's shot.
    const time = performance.now(), dt = Math.min(0.3, (time - last.current) / 1000); last.current = time;
    const t = rolling.current, list = balls.current, px = Math.max(10, Math.round(R * 2 * v.k));
    hit.current -= dt;
    if (t) {
      const was = list.map((b) => [b.x, b.y]);
      let on = true; due.current += dt; t.knock = 0; t.drop = false;
      for (; due.current > 0 && on; due.current -= 1 / 480) on = step(list, t);
      list.forEach((b, i) => turns.current.set(b.n, roll(turns.current.get(b.n) ?? still(b.n), (b.x - was[i][0]) / R, (b.y - was[i][1]) / R)));
      if (t.knock > 8) clack(t.knock / 260, 1500);
      if (t.drop) clack(0.8, 190);
      if (!on) { rolling.current = null; balls.current = state.balls.map((b) => ({ ...b })); setMoving(false); rest.current?.(); }
    }
    ground(c, v.k);
    c.save(); c.translate(EDGE, EDGE);
    const [cx, cy] = cue(), [dx, dy] = way.current;
    if (can) {
      const a = aim(list, cx, cy, dx, dy);
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.5; c.setLineDash([2.4, 1.8]); c.beginPath(); c.moveTo(cx + dx * R * 1.4, cy + dy * R * 1.4); c.lineTo(a.x, a.y); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.arc(a.x, a.y, R, 0, 7); c.stroke();
      if (a.hit) { c.strokeStyle = '#ffd36b'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(a.hit.x, a.hit.y); c.lineTo(a.hit.x + a.tx * 16, a.hit.y + a.ty * 16); c.stroke(); }
    }
    for (const b of list) {
      if (b.in && !(b.n === 0 && place.current)) continue;
      const x = b.n ? b.x : cx, y = b.n ? b.y : cy, m = turns.current.get(b.n) ?? still(b.n), key = `${px},${v.turned},${m.map((n) => n.toFixed(2)).join()}`;
      let p = pics.current.get(b.n);
      if (!p) pics.current.set(b.n, (p = { el: document.createElement('canvas'), key: '' }));
      // The lamp hangs at the upper left of the screen, however the table lies.
      if (p.key !== key) { paintBall(p.el, px, b.n, m, v.turned ? -0.38 : -0.38, v.turned ? 0.38 : -0.42); p.key = key; }
      const s = c.createRadialGradient(x + 0.7, y + 0.9, R * 0.4, x + 0.7, y + 0.9, R * 1.45); s.addColorStop(0, 'rgba(0,15,8,.6)'); s.addColorStop(1, 'rgba(0,15,8,0)'); disc(c, x + 0.7, y + 0.9, R * 1.45, s);
      c.drawImage(p.el, x - R, y - R, R * 2, R * 2);
    }
    if (can && state.hand) { c.strokeStyle = canPlace(state, cx, cy) ? '#ffd36b' : '#ff5d5d'; c.lineWidth = 0.6; c.beginPath(); c.arc(cx, cy, R + 1.6, 0, 7); c.stroke(); }
    if (can || hit.current > 0) {
      const back = R + 1.5 + (can ? pullRef.current * 26 : 0); c.save(); c.translate(cx, cy); c.rotate(Math.atan2(dy, dx) + Math.PI);
      c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(back, 1.4, 120, 1.6);
      const g = c.createLinearGradient(0, -1.2, 0, 1.2); g.addColorStop(0, '#f6dfb0'); g.addColorStop(1, '#a87a3e');
      c.fillStyle = g; c.beginPath(); c.moveTo(back, -0.6); c.lineTo(back + 120, -1.5); c.lineTo(back + 120, 1.5); c.lineTo(back, 0.6); c.fill();
      c.fillStyle = '#3f86b5'; c.fillRect(back, -0.6, 1, 1.2); c.fillStyle = '#fff'; c.fillRect(back + 1, -0.62, 2, 1.24); c.fillStyle = '#7d0b2a'; c.fillRect(back + 75, -1.4, 45, 2.8); c.restore();
    }
    c.restore();
  });
  const pullRef = useRef(0); pullRef.current = pull;
  const point = (e: React.PointerEvent): void => {
    const p = at(e), x = p[0] - EDGE, y = p[1] - EDGE, [cx, cy] = cue();
    if (drag.current === 'ball') { place.current = [Math.max(R, Math.min(state.broke ? L - R : L / 4, x)), Math.max(R, Math.min(B - R, y))]; return; }
    const d = Math.hypot(x - cx, y - cy);
    if (d > R) way.current = [(x - cx) / d, (y - cy) / d];
  };
  const shoot = (power: number): void => {
    setPull(0); grab.current = null;
    const [x, y] = cue(), [dx, dy] = way.current;
    if (can && power > 0.04 && (!state.hand || canPlace(state, x, y))) onShot({ dx, dy, power, ...(state.hand ? { x, y } : {}) });
  };
  const turnBy = (a: number): void => { const [x, y] = way.current; way.current = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
  return (
    <>
      <div className="game-table">
        <canvas ref={ref} role="img" aria-label="Більярдний стіл. Потягніть по сукну, щоб прицілитися" onPointerDown={(e) => {
          if (!can) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = at(e), [cx, cy] = cue(); drag.current = state.hand && Math.hypot(p[0] - EDGE - cx, p[1] - EDGE - cy) < R * 2.6 ? 'ball' : 'aim'; point(e);
        }} onPointerMove={(e) => { if (can && drag.current) point(e); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />
      </div>
      <div className="cue" role="slider" tabIndex={0} aria-label="Сила удару: потягніть кий униз і відпустіть" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pull * 100)} aria-disabled={!can} style={{ '--pull': pull } as React.CSSProperties}
        onPointerDown={(e) => { if (!can) return; e.currentTarget.setPointerCapture(e.pointerId); grab.current = e.clientY; }}
        onPointerMove={(e) => { if (grab.current !== null) setPull(Math.max(0, Math.min(1, (e.clientY - grab.current) / (e.currentTarget.clientHeight * 0.55)))); }}
        onPointerUp={() => { if (grab.current !== null) shoot(pull); }} onPointerCancel={() => { grab.current = null; setPull(0); }}
        onKeyDown={(e) => { const k = { ArrowDown: 0.05, ArrowUp: -0.05 }[e.key]; if (k) setPull((p) => Math.max(0, Math.min(1, p + k))); else if (e.key === 'ArrowLeft') turnBy(-0.01); else if (e.key === 'ArrowRight') turnBy(0.01); else if (e.key === 'Enter' || e.key === ' ') shoot(pull); else return; e.preventDefault(); }}><span>{Math.round(pull * 100)}%</span></div>
    </>
  );
}
