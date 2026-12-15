import { ownSpot, type RoadTile } from './osmTile';

/** A coin in the city: `y` is how high it hangs. They are the score of one ride, not money: money is given only by the server. */
export interface Coin { id: string; x: number; y: number; z: number }
/** Coins in a row and between them, the road from one row to the next, how long a taken one is away, and how near and from which width of road. */
const ROW = 9, STEP = 4.5, GAP = 27, BACK_MS = 60_000, NEAR = 2.4, ROAD = 5, EDGE = 4;
/** Every fourth row hangs in the air, in an arch from LOW to HIGH, for those who fly. */
const LOW = 10, HIGH = 18, GROUND = 1;

/** The rows of one tile, always the same: along its car roads, in the right lane, along the middle, from one side to the other, or in the air. */
export function placeCoins(roads: readonly RoadTile[], tile: string, ox: number, oz: number): Coin[] {
  const out: Coin[] = [];
  let row = Math.abs(Math.round(ox / 200) * 2 + Math.round(oz / 200)), n = -4;
  for (const r of roads) if (r.width >= ROAD) for (let i = 1; i < r.points.length; i++) {
    const a = r.points[i - 1], b = r.points[i], len = Math.hypot(b.x - a.x, b.z - a.z); if (!len) continue;
    const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
    for (let s = STEP / 2; s < len; s += STEP) {
      if (n >= ROW) { n = -Math.round(GAP / STEP); row++; }
      const k = n++; if (k < 0) continue;
      const t = k / (ROW - 1), side = [1, 0, 1 - 2 * t, 0][row % 4], o = (r.width / 5) * side, air = row % 4 === 3;
      const x = a.x + dx * s - dz * o, z = a.z + dz * s + dx * o;
      if (!ownSpot(x, z, EDGE) || out.some((c) => Math.hypot(c.x - ox - x, c.z - oz - z) < STEP * 0.7)) continue;
      out.push({ id: `${tile}:${out.length}`, x: ox + x, y: air ? LOW + (HIGH - LOW) * Math.sin(Math.PI * t) : GROUND, z: oz + z });
    }
  }
  return out;
}

export class Coins {
  private readonly tiles = new Map<string, Coin[]>();
  private readonly back = new Map<string, number>();
  /** Taken on this ride. */
  count = 0;

  add(tile: string, coins: Coin[]): void { this.tiles.set(tile, coins); }
  remove(tile: string): void { this.tiles.delete(tile); }
  there(c: Coin, now: number): boolean { return (this.back.get(c.id) ?? 0) <= now; }
  /** The coins that can be taken within `reach` of a place. */
  near(x: number, z: number, reach: number, now: number): Coin[] {
    const out: Coin[] = [];
    for (const t of this.tiles.values()) for (const c of t) if (Math.abs(c.x - x) < reach && Math.abs(c.z - z) < reach && Math.hypot(c.x - x, c.z - z) < reach && this.there(c, now)) out.push(c);
    return out;
  }
  /** Takes every coin the rider passed on the way from one place to the next, however fast; a giant reaches further. */
  take(from: { x: number; z: number }, to: { x: number; y: number; z: number }, size: number, now: number): Coin[] {
    const dx = to.x - from.x, dz = to.z - from.z, l2 = dx * dx + dz * dz, r = NEAR * size, got: Coin[] = [];
    for (const c of this.near(to.x, to.z, Math.sqrt(l2) + r, now)) {
      const k = l2 ? Math.max(0, Math.min(1, ((c.x - from.x) * dx + (c.z - from.z) * dz) / l2)) : 0;
      if (Math.hypot(from.x + dx * k - c.x, from.z + dz * k - c.z) < r && Math.abs(to.y + size - c.y) < 1.4 + size) { this.back.set(c.id, now + BACK_MS); got.push(c); }
    }
    this.count += got.length; return got;
  }
}
