import { ownSpot, type RoadTile } from './osmTile';

/** What lies on the streets of the city: ride through one and it works for a while. Only for the rider's own fun, so it stays in the browser. */
export type BoostKind = 'turbo' | 'fly' | 'giant' | 'ghost';
/** How long it works, and how long after it was taken the same spot can be taken again. */
export const BOOSTS: Record<BoostKind, { name: string; ms: number; wait: number }> = {
  turbo: { name: 'Нітро', ms: 10_000, wait: 20_000 },
  fly: { name: 'Політ', ms: 8_000, wait: 45_000 },
  giant: { name: 'Гігант', ms: 10_000, wait: 30_000 },
  ghost: { name: 'Привид', ms: 6_000, wait: 40_000 },
};
export const BOOST_KINDS = Object.keys(BOOSTS) as BoostKind[];
export interface BoostSpot { id: string; kind: BoostKind; x: number; z: number }
export interface ActiveBoost { kind: BoostKind; left: number; /** How many of the same kind work on top of each other; only nitro does. */ level?: number }
/** Nitro stands at every second spot, so the next bottle can be reached while the last one still burns. */
const ORDER: BoostKind[] = ['turbo', 'fly', 'turbo', 'giant', 'turbo', 'ghost'];
export const NITRO_MAX = 3;

/** How near the wheels must pass, how low, how far apart two spots are, and from which width a road has them. */
const TAKE = 2.2, LOW = 4, APART = 85, ROAD = 6, EDGE = 20;

/** The spots of one tile, always the same: in the right-hand lane of its car roads, turn by turn through the kinds. */
export function placeBoosts(roads: readonly RoadTile[], tile: string, ox: number, oz: number): BoostSpot[] {
  const out: BoostSpot[] = [];
  let turn = Math.abs(Math.round(ox / 200) * 3 + Math.round(oz / 200)), gone = APART / 2;
  for (const r of roads) if (r.width >= ROAD) for (let i = 1; i < r.points.length; i++) {
    const a = r.points[i - 1], b = r.points[i], len = Math.hypot(b.x - a.x, b.z - a.z);
    if (!len) continue;
    const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, o = r.width / 5;
    for (let s = 0; s < len; s += 5) {
      gone += Math.min(5, len - s);
      if (gone < APART) continue;
      const x = ox + a.x + dx * s - dz * o, z = oz + a.z + dz * s + dx * o;
      // Not by the edge of the tile, where the next tile may have put one down already.
      if (!ownSpot(x - ox, z - oz, EDGE) || out.some((p) => Math.hypot(p.x - x, p.z - z) < APART * 0.8)) continue;
      gone = 0; out.push({ id: `${tile}:${out.length}`, kind: ORDER[turn++ % ORDER.length], x, z });
    }
  }
  return out;
}

export class Boosts {
  private readonly tiles = new Map<string, BoostSpot[]>();
  /** When a taken spot is ready again. Kept when its tile is put away, so riding off and back does not refill it. */
  private readonly ready = new Map<string, number>();
  private readonly until = new Map<BoostKind, number>();

  private bottles = 0;
  /** How many bottles of nitro burn now, 0 … NITRO_MAX. */
  nitro(now: number): number { return this.on('turbo', now) ? Math.max(1, this.bottles) : 0; }

  add(tile: string, spots: BoostSpot[]): void { this.tiles.set(tile, spots); }
  remove(tile: string): void { this.tiles.delete(tile); }
  *spots(): Iterable<BoostSpot> { for (const t of this.tiles.values()) yield* t; }
  /** Milliseconds until the spot can be taken again; 0 when it can. */
  wait(s: BoostSpot, now: number): number { return Math.max(0, (this.ready.get(s.id) ?? 0) - now); }
  on(kind: BoostKind, now: number): boolean { return (this.until.get(kind) ?? 0) > now; }
  active(now: number): ActiveBoost[] { return BOOST_KINDS.flatMap((kind) => { const left = (this.until.get(kind) ?? 0) - now; return left > 0 ? [{ kind, left, ...(kind === 'turbo' ? { level: this.nitro(now) } : {}) }] : []; }); }
  /** Takes what the rider is passing through. Different kinds work together; the same kind again adds its time, up to twice as long; nitro also gets stronger, up to three bottles. */
  take(x: number, z: number, y: number, now: number): BoostKind | null {
    if (y > LOW) return null;
    for (const s of this.spots()) if (Math.hypot(s.x - x, s.z - z) < TAKE && !this.wait(s, now)) {
      this.ready.set(s.id, now + BOOSTS[s.kind].wait); const ms = BOOSTS[s.kind].ms; if (s.kind === 'turbo') this.bottles = Math.min(NITRO_MAX, this.nitro(now) + 1);
      this.until.set(s.kind, Math.min(now + 2 * ms, Math.max(now, this.until.get(s.kind) ?? 0) + ms));
      return s.kind;
    }
    return null;
  }
}
