import { useMemo, useRef } from 'react';
import { GOAL, HH, HW, MALLET, PUCK, faceOff, pcHand, play, unpack, type HockeyState } from '../game/hockey';
import type { Side } from '../net/match';
import { disc, painted, useTable } from './canvas';
import { clack, ding } from './sound';

const EDGE = 9, W = HW + EDGE * 2, H = HH + EDGE * 2;
function table(c: CanvasRenderingContext2D): void {
  const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#15244a'); g.addColorStop(0.5, '#2c4a8c'); g.addColorStop(1, '#15244a');
  c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, W, H, 13); c.fill();
  c.strokeStyle = '#7cc9ff'; c.lineWidth = 0.8; c.beginPath(); c.roundRect(3.5, 3.5, W - 7, H - 7, 10); c.stroke();
  c.translate(EDGE, EDGE);
  const ice = c.createRadialGradient(HW / 2, HH * 0.42, 10, HW / 2, HH / 2, 125); ice.addColorStop(0, '#ffffff'); ice.addColorStop(0.7, '#e4eef7'); ice.addColorStop(1, '#bccfe0');
  c.fillStyle = ice; c.beginPath(); c.roundRect(0, 0, HW, HH, 4); c.fill();
  // The holes the air comes from.
  c.fillStyle = 'rgba(60,90,120,.2)'; for (let x = 2.5; x < HW; x += 5) for (let y = 2.5; y < HH; y += 5) { c.beginPath(); c.arc(x, y, 0.32, 0, 7); c.fill(); }
  c.lineWidth = 1.2; c.strokeStyle = '#d3224f'; c.beginPath(); c.moveTo(0, HH / 2); c.lineTo(HW, HH / 2); c.stroke();
  c.strokeStyle = '#2d6fc0'; c.beginPath(); c.arc(HW / 2, HH / 2, 16, 0, 7); c.stroke(); disc(c, HW / 2, HH / 2, 1.6, '#d3224f');
  for (const y of [0, HH]) { c.beginPath(); c.arc(HW / 2, y, 27, y ? Math.PI : 0, y ? Math.PI * 2 : Math.PI); c.stroke(); }
  for (const y of [0, HH]) { c.fillStyle = '#080b14'; c.fillRect((HW - GOAL) / 2, y ? HH : -5, GOAL, 5); c.fillStyle = '#d3224f'; c.fillRect((HW - GOAL) / 2, y ? HH - 0.6 : -0.6, GOAL, 1.2); }
  // The rail throws a soft shadow on the ice.
  c.strokeStyle = 'rgba(10,25,50,.28)'; c.lineWidth = 2.4; c.strokeRect(0.6, 0.6, HW - 1.2, HH - 1.2);
}
function mallet(c: CanvasRenderingContext2D, x: number, y: number, color: string, dark: string): void {
  disc(c, x + 1.2, y + 1.8, MALLET, 'rgba(10,25,50,.3)'); disc(c, x, y, MALLET, dark);
  const g = c.createRadialGradient(x - 2, y - 2.5, 1, x, y, MALLET); g.addColorStop(0, '#fff'); g.addColorStop(0.25, color); g.addColorStop(1, dark); disc(c, x, y, MALLET - 0.7, g);
  disc(c, x + 0.3, y + 0.6, 3.5, 'rgba(0,0,0,.28)'); const k = c.createRadialGradient(x - 1.2, y - 1.4, 0.3, x, y, 3.4); k.addColorStop(0, '#fff'); k.addColorStop(0.4, color); k.addColorStop(1, dark); disc(c, x, y, 3.2, k);
}

/** The table before the first touch, for the launcher. */
export const hockeyStill = Object.assign((c: CanvasRenderingContext2D) => {
  table(c); const g = faceOff();
  mallet(c, g.hands[1].x, g.hands[1].y, '#4b9be8', '#174a86'); mallet(c, g.hands[0].x, g.hands[0].y, '#ef3f68', '#7d0b2a');
  disc(c, g.puck.x, g.puck.y, PUCK, '#14161c');
}, { size: { w: W, h: H } });

/** `server` gives the latest word of the server; without it the table is for training against a slow machine. */
export function Hockey({ side = 0, server, onHand, level, onScore, onEnd }: { side?: Side; server?: () => number[] | null; onHand?: (x: number, y: number) => void; /** Against the computer: how well it plays. Without it the table is for practice. */ level?: 0 | 1 | 2; onScore?: (s: [number, number]) => void; /** Against the computer: first to seven; 0 is you. */ onEnd?: (winner: 0 | 1) => void }) {
  const ended = useRef(false), s = useRef<HockeyState>(faceOff()), want = useRef<[number, number] | null>(null), seen = useRef<number[] | null>(null), sent = useRef(0), spoke = useRef(''), ground = useMemo(() => painted(W, H, table), []), foe = (1 - side) as Side;
  const { ref, at } = useTable(W, H, { turn: true, flip: side === 1 }, (c, v, dt) => {
    const now = performance.now(), g = s.current, hands: ([number, number] | null)[] = [null, null];
    hands[side] = want.current;
    const word = server?.() ?? null;
    if (server) {
      if (word) hands[foe] = [word[4 + foe * 2], word[5 + foe * 2]];
      if (word && word !== seen.current) {
        const o = unpack(word), far = Math.hypot(o.puck.x - g.puck.x, o.puck.y - g.puck.y), goal = seen.current && (o.score[0] !== g.score[0] || o.score[1] !== g.score[1]), k = far > 35 || o.wait > 0 || !seen.current ? 1 : 0.35;
        // Nearly right is drawn nearer step by step, so the puck never jumps.
        g.puck.x += (o.puck.x - g.puck.x) * k; g.puck.y += (o.puck.y - g.puck.y) * k; g.puck.vx = o.puck.vx; g.puck.vy = o.puck.vy; g.wait = o.wait; g.winner = o.winner; g.score = o.score; seen.current = word;
        if (goal) ding();
      }
      const w = want.current, key = w ? `${w[0].toFixed(1)},${w[1].toFixed(1)}` : '';
      if (w && (now - sent.current > 33 && (key !== spoke.current || now - sent.current > 4000))) { sent.current = now; spoke.current = key; onHand?.(w[0], w[1]); }
    } else hands[1] = level === undefined ? [HW / 2 + (g.puck.x - HW / 2) * 0.55, g.puck.y < 70 && g.puck.vy > -40 ? g.puck.y : 24] : pcHand(g, level);
    const score = [...g.score] as [number, number], heard = play(g, hands, dt);
    if (server) { g.score = score; g.winner = null; } else if (level !== undefined) { if (g.score[0] !== score[0] || g.score[1] !== score[1]) onScore?.([...g.score]); if (g.winner !== null && !ended.current) { ended.current = true; onEnd?.(g.winner); } } else if (g.winner !== null) { g.winner = null; g.score = [0, 0]; }
    if (heard === 'hit') clack(0.7, 620); else if (heard === 'wall') clack(0.35, 420); else if (heard === 'goal' && !server) ding();
    ground(c, v.k);
    c.save(); c.translate(EDGE, EDGE);
    mallet(c, g.hands[foe].x, g.hands[foe].y, '#4b9be8', '#174a86'); mallet(c, g.hands[side].x, g.hands[side].y, '#ef3f68', '#7d0b2a');
    const { x, y } = g.puck;
    disc(c, x + 0.7, y + 1, PUCK, 'rgba(10,25,50,.35)'); disc(c, x, y, PUCK, '#14161c'); c.strokeStyle = '#ffb02e'; c.lineWidth = 0.8; c.beginPath(); c.arc(x, y, PUCK - 1.4, 0, 7); c.stroke();
    c.restore();
  });
  const move = (e: React.PointerEvent) => { const [x, y] = at(e); want.current = [x - EDGE, y - EDGE]; };
  return <canvas ref={ref} role="img" aria-label="Стіл для аерохокею. Ваша біта червона" style={{ cursor: 'none' }} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={move} />;
}
