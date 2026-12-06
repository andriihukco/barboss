import { RULES } from '../game/content';
import { BACKROOMS, DOOR_X, GAMES_PROPS, HALF_D, PROPS, RIGHT, SCREEN, SIDE_X, SIZE, leftEdge, windowsOf } from '../game/layout';
import { color } from './tokens';

/** Somebody on the plan. */
export interface Mark { x: number; z: number; name: string; kind: 'me' | 'player' | 'guest' | 'staff' }
/** The hall right now: how many extra sections are open, where the sliding wall stands, and everybody inside. */
export interface PlanState { stage: number; left: number; people: Mark[] }

export const MARKS: Record<Mark['kind'], [fill: string, label: string]> = { me: [color.cherry, 'Ви'], player: [color.leaf, 'Гравці'], guest: ['#8a7f76', 'Гості'], staff: [color.gold, 'Бармени'] };
const BACK = Math.min(-HALF_D, ...BACKROOMS.map((r) => r.z)), EDGE = 0.9;
/** The games room reaches further left than the hall while the hall is small. */
export const edgeOf = (p: PlanState) => Math.min(p.left, ...BACKROOMS.map((r) => r.x0));
/** Metres the drawing covers, margins included. */
export const planSize = (p: PlanState): [w: number, h: number] => [RIGHT - edgeOf(p) + EDGE * 2, HALF_D - BACK + EDGE * 2];
export const hallSize = (p: PlanState) => { const w = RIGHT - p.left, d = HALF_D * 2; return { w, d, area: Math.round(w * d) }; };

const FURNITURE: [RegExp, string][] = [[/sofa|armchair|retro-chair/, '#b98a68'], [/bistro-chair|bar-stool/, '#cfae8c'], [/table|piano/, '#96714f'], [/bar-counter|back-shelf/, '#6b4630'], [/cabinet|pinball|music-box|hockey|foosball|pool/, '#7d93a8'], [/pa-speaker|hifi/, '#4a4744'], [/plant/, '#8fae86']];
/** Words on the floor: text, x, z, the section they belong to. */
const ROOMS: [string, number, number, number][] = [['БАР', 0, -2.9, 0], ['КАРАОКЕ', 4.3, 1, 0], ['ІГРИ', 5.2, -1.4, 0], ['КАМІН', -5.2, -3.4, 0], ['БІЛЬЯРД', -9.6, -0.95, 1], ['НАСТІЛЬНІ ІГРИ', -16.9, -1.15, 2], ['РОЯЛЬ', -26.1, -1.4, 3]];
const BEHIND: Record<string, string> = { games: 'ІГРОТЕКА', scullery: 'МИЙКА', passage: 'ПРОХІД' };

/** Draws the hall from above into a box of the canvas; the street is at the bottom. The same drawing hangs on the wall and fills the window. */
export function drawPlan(c: CanvasRenderingContext2D, p: PlanState, bx: number, by: number, bw: number, bh: number, names = false): void {
  const [mw, mh] = planSize(p), k = Math.min(bw / mw, bh / mh), ox = bx + (bw - mw * k) / 2 + (EDGE - edgeOf(p)) * k, oz = by + (bh - mh * k) / 2 + (EDGE - BACK) * k;
  const X = (x: number) => ox + x * k, Z = (z: number) => oz + z * k, box = (fill: string, x0: number, z0: number, x1: number, z1: number) => { c.fillStyle = fill; c.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k); };
  const word = (t: string, x: number, z: number, size: number, fill: string, weight = 700) => { c.font = `${weight} ${size}px 'IBM Plex Sans', sans-serif`; c.fillStyle = fill; c.fillText(t, x, z); };
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  const wall = color.wood, floor = '#fffdf9', t = 0.16;
  for (const r of BACKROOMS) { box(wall, r.x0 - t, r.z - t, r.x1 + t, -HALF_D + t); box('#f3e9dc', r.x0, r.z, r.x1, -HALF_D); }
  box(wall, p.left - t, -HALF_D - t, RIGHT + t, HALF_D + t); box(floor, p.left, -HALF_D, RIGHT, HALF_D);
  for (const r of BACKROOMS) box('#f3e9dc', r.door[0], -HALF_D - t, r.door[1], -HALF_D);
  for (let s = 0; s <= p.stage; s++) for (const [a, e] of windowsOf(s)) if (a > p.left) box('#9cc3d8', a, HALF_D, e, HALF_D + t);
  box(floor, DOOR_X - 0.6, HALF_D, DOOR_X + 0.6, HALF_D + t); box('#bfe3ee', SIDE_X - 0.6, HALF_D, SIDE_X + 0.6, HALF_D + t);
  for (const o of [...PROPS, ...GAMES_PROPS]) {
    const s = SIZE[o.model], fill = FURNITURE.find(([r]) => r.test(o.model))?.[1] ?? '#d8cabb';
    if (!s || o.y !== undefined || o.stage > p.stage || o.z > HALF_D || (o.x < p.left && o.z > -HALF_D)) continue;
    c.save(); c.translate(X(o.x), Z(o.z)); c.rotate(-o.yaw); c.fillStyle = fill;
    c.beginPath(); c.roundRect((-s[0] / 2) * k, (-s[1] / 2) * k, s[0] * k, s[1] * k, 0.08 * k); c.fill(); c.restore();
  }
  box(color.cherryDark, SCREEN[0] - 0.05, SCREEN[2] - SCREEN[3] / 2, RIGHT, SCREEN[2] + SCREEN[3] / 2);
  const small = Math.max(8, 0.34 * k);
  for (const [text, x, z, s] of ROOMS) if (s <= p.stage && x > p.left) word(text, X(x), Z(z), small, text === 'БАР' ? '#fff' : color.wood2);
  for (const r of BACKROOMS) word(BEHIND[r.id] ?? '', X((r.x0 + r.x1) / 2), Z(r.id === 'games' ? -10 : (r.z - HALF_D) / 2), small, color.wood2);
  word('ВХІД ▲', X(DOOR_X), Z(HALF_D + 0.55), small, color.cherry, 800);
  const { w, d } = hallSize(p);
  word(`↔ ${w.toFixed(w % 1 ? 1 : 0)} м`, X((p.left + Math.min(RIGHT, DOOR_X - 1)) / 2), Z(HALF_D + 0.55), small, color.wood2);
  c.save(); c.translate(X(RIGHT + 0.55), Z(0)); c.rotate(-Math.PI / 2); word(`↔ ${d} м`, 0, 0, small, color.wood2); c.restore();
  // The player is drawn last, so nobody covers them.
  for (const m of [...p.people].sort((a, b) => +(a.kind === 'me') - +(b.kind === 'me'))) {
    const r = Math.max(m.kind === 'me' ? 6 : 4.5, (m.kind === 'me' ? 0.3 : 0.22) * k);
    c.beginPath(); c.arc(X(m.x), Z(m.z), r, 0, 7); c.fillStyle = MARKS[m.kind][0]; c.fill(); c.lineWidth = Math.max(1.5, r * 0.28); c.strokeStyle = '#fff'; c.stroke();
    if (names && (m.kind === 'me' || m.kind === 'player')) { const n = m.kind === 'me' ? 'Ви' : m.name; c.font = `700 12px 'IBM Plex Sans', sans-serif`; c.lineWidth = 3; c.strokeText(n, X(m.x), Z(m.z) - r - 8); word(n, X(m.x), Z(m.z) - r - 8, 12, color.wood); }
  }
  c.restore();
}

/** The sheet in the frame on the wall: the plan, and next to it what the corner is for. */
export function drawBoard(c: CanvasRenderingContext2D, p: PlanState): void {
  const { width: w, height: h } = c.canvas;
  c.fillStyle = color.cream; c.fillRect(0, 0, w, h); c.fillStyle = color.cherry; c.fillRect(0, 0, w, h * 0.13);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `800 ${h * 0.075}px 'IBM Plex Sans', sans-serif`; c.fillText('КУТОЧОК СПОЖИВАЧА', w / 2, h * 0.07);
  const side = w * 0.62;
  drawPlan(c, p, w * 0.01, h * 0.14, side - w * 0.02, h * 0.85);
  c.textAlign = 'left';
  const rows: [string, number, string][] = [['План зали', 0.065, color.cherry], [`Площа: ${hallSize(p).area} м²`, 0.05, color.wood], [`Людей зараз: ${p.people.length}`, 0.05, color.wood], ['Правила', 0.065, color.cherry], ...RULES.map(([t]): [string, number, string] => [t, 0.05, color.wood]), ['Натисніть, щоб відкрити', 0.042, color.wood2]];
  rows.forEach(([t, s, fill], i) => { c.fillStyle = fill; c.font = `${s > 0.06 ? 800 : 600} ${h * s}px 'IBM Plex Sans', sans-serif`; c.fillText(t, side, h * (0.23 + i * 0.095), w - side - w * 0.02); });
}
export const emptyPlan: PlanState = { stage: 0, left: leftEdge(0), people: [] };
