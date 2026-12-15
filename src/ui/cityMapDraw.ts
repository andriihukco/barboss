/** Draws the navigator's map. The city is cut into squares, each with its shapes ready, so a frame draws only what is in sight. */
import { Streets, type At, type CityMap } from '../game/cityMap';
import { RIDE_RADIUS_M } from '../game/osmTile';
import { cityMap as ink } from './tokens';

const CELL = 200;
interface Cell { houses: Path2D; lanes: Path2D; streets: Path2D; avenues: Path2D }
export interface MapArt { cells: Map<string, Cell>; water: Path2D; streets: () => Streets }

export function prepareMap(m: CityMap, net?: () => Streets): MapArt {
  const cells = new Map<string, Cell>(), water = new Path2D();
  const cell = (x: number, z: number): Cell => { const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; let c = cells.get(k); if (!c) cells.set(k, c = { houses: new Path2D(), lanes: new Path2D(), streets: new Path2D(), avenues: new Path2D() }); return c; };
  for (const h of m.houses) {
    // The same turn as the houses of the city (scene/cityTile.ts).
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw), p = cell(h.x, h.z).houses, at = (u: number, v: number): [number, number] => [h.x + u * c + v * s, h.z - u * s + v * c];
    p.moveTo(...at(-h.w / 2, -h.d / 2)); p.lineTo(...at(h.w / 2, -h.d / 2)); p.lineTo(...at(h.w / 2, h.d / 2)); p.lineTo(...at(-h.w / 2, h.d / 2)); p.closePath();
  }
  for (const r of m.roads) for (let i = 1; i < r.points.length; i++) {
    const a = r.points[i - 1], b = r.points[i], c = cell((a.x + b.x) / 2, (a.z + b.z) / 2), p = r.width >= 10 ? c.avenues : r.width >= 5 ? c.streets : c.lanes;
    p.moveTo(a.x, a.z); p.lineTo(b.x, b.z);
  }
  for (const w of m.water) { w.forEach((p, i) => (i ? water.lineTo(p.x, p.z) : water.moveTo(p.x, p.z))); water.closePath(); }
  let streets: Streets | null = null;
  return { cells, water, streets: net ?? (() => (streets ??= new Streets(m.roads))) };
}

export interface MapView { /** The place in the middle, and where the middle is on the canvas. */ at: At; mid: readonly [number, number]; /** Pixels per metre. */ scale: number; /** How far the map is turned, radians. */ turn: number }
/** Canvas pixels of a place on the map. */
export const toScreen = (v: MapView, p: At): [number, number] => { const x = (p.x - v.at.x) * v.scale, y = (p.z - v.at.z) * v.scale, c = Math.cos(v.turn), s = Math.sin(v.turn); return [v.mid[0] + x * c - y * s, v.mid[1] + x * s + y * c]; };

export function drawMap(x: CanvasRenderingContext2D, art: MapArt | null, v: MapView, route: readonly At[] | null, goal: At | null, dpr: number): void {
  const { width: w, height: h } = x.canvas;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = ink.land; x.fillRect(0, 0, w, h);
  const c = Math.cos(v.turn) * v.scale, s = Math.sin(v.turn) * v.scale;
  const world = () => x.setTransform(c, s, -s, c, v.mid[0] - v.at.x * c + v.at.z * s, v.mid[1] - v.at.x * s - v.at.z * c);
  world(); x.lineCap = x.lineJoin = 'round';
  if (art) {
    const far = Math.hypot(Math.max(v.mid[0], w - v.mid[0]), Math.max(v.mid[1], h - v.mid[1])) / v.scale + CELL * 1.2, seen: Cell[] = [];
    for (const [k, cell] of art.cells) { const [i, j] = k.split(',').map(Number); if (Math.hypot((i + 0.5) * CELL - v.at.x, (j + 0.5) * CELL - v.at.z) < far) seen.push(cell); }
    x.fillStyle = ink.water; x.fill(art.water);
    // Houses are dust when the whole city is on the screen.
    if (v.scale / dpr > 0.22) { x.fillStyle = ink.house; for (const q of seen) x.fill(q.houses); }
    for (const [key, color, metres, pixels] of [['lanes', ink.lane, 4, 1], ['streets', ink.street, 7, 1.6], ['avenues', ink.avenue, 13, 2.6]] as const) { x.strokeStyle = color; x.lineWidth = Math.max(metres, (pixels * dpr) / v.scale); for (const q of seen) x.stroke(q[key]); }
  }
  // Where the city ends.
  x.strokeStyle = ink.route; x.globalAlpha = 0.5; x.lineWidth = (2 * dpr) / v.scale; x.setLineDash([(6 * dpr) / v.scale, (6 * dpr) / v.scale]); x.beginPath(); x.arc(0, 0, RIDE_RADIUS_M, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
  if (route && route.length > 1) {
    x.beginPath(); route.forEach((p, i) => (i ? x.lineTo(p.x, p.z) : x.moveTo(p.x, p.z)));
    x.strokeStyle = ink.land; x.lineWidth = Math.max(12, (7 * dpr) / v.scale); x.stroke(); x.strokeStyle = ink.route; x.lineWidth = Math.max(8, (4.5 * dpr) / v.scale); x.stroke();
  }
  x.setTransform(1, 0, 0, 1, 0, 0);
  if (goal) pin(x, ...toScreen(v, goal), dpr);
}
/** A flag pin whose tip stands on the place. */
export function pin(x: CanvasRenderingContext2D, px: number, py: number, dpr: number): void {
  x.save(); x.translate(px, py); x.scale(dpr, dpr); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-3, -8, -9, -11, -9, -18); x.arc(0, -18, 9, Math.PI, 0); x.bezierCurveTo(9, -11, 3, -8, 0, 0); x.closePath();
  x.fillStyle = ink.route; x.strokeStyle = ink.land; x.lineWidth = 2; x.stroke(); x.fill(); x.beginPath(); x.arc(0, -18, 3.5, 0, 7); x.fillStyle = ink.land; x.fill(); x.restore();
}
/** The player: an arrow that points the way they ride. */
export function arrow(x: CanvasRenderingContext2D, px: number, py: number, turn: number, dpr: number): void {
  x.save(); x.translate(px, py); x.rotate(turn); x.scale(dpr, dpr); x.beginPath(); x.moveTo(0, -11); x.lineTo(8, 9); x.lineTo(0, 4.5); x.lineTo(-8, 9); x.closePath();
  x.fillStyle = ink.me; x.strokeStyle = ink.land; x.lineWidth = 2.5; x.lineJoin = 'round'; x.stroke(); x.fill(); x.restore();
}
