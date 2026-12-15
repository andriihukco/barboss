import type { BuildingTile, RoadTile } from './osmTile';

/** Half the width a rider needs, the longest step tested at once, the edge of one cell of the index, and the narrowest road that counts as a street. */
const BODY = 0.45, STEP = 0.3, CELL = 20, STREET = 3.5;
/** How wide a pavement with its kerb is, and from which width a street has one (the same numbers as scene/cityStreet.ts). */
const PAVEMENT = 3.4, CAR_ROAD = 5;
/** A house over a street starts this high; a rider is this tall, and a roof this little above the wheels is ridden up onto. */
const ARCH = 3.6, TALL = 1.8, EDGE = 0.5;

interface Box { x: number; z: number; cos: number; sin: number; hw: number; hd: number; /** Where it starts and ends above the ground. */ lo: number; hi: number; /** A thing that stands there even on a street: a parked car, a tree. */ post?: boolean }
interface Street { ax: number; az: number; bx: number; bz: number; half: number }
interface Cell { boxes: Box[]; streets: Street[] }
export interface Spot { x: number; z: number }

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));
/** The nearest point of a street's middle line. */
const onto = (s: Street, x: number, z: number): Spot => {
  const dx = s.bx - s.ax, dz = s.bz - s.az, k = clamp01(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1));
  return { x: s.ax + dx * k, z: s.az + dz * k };
};

/** The buildings that a street runs through for more than a few metres: they stand on pillars over it, and stop nobody. */
export function overStreets(buildings: readonly BuildingTile[], roads: readonly RoadTile[]): Set<BuildingTile> {
  const cells = new Map<string, BuildingTile[]>(), count = new Map<BuildingTile, number>(), out = new Set<BuildingTile>();
  for (const b of buildings) {
    const r = Math.hypot(b.w, b.d) / 2;
    for (let i = Math.floor((b.x - r) / CELL); i <= Math.floor((b.x + r) / CELL); i++) for (let j = Math.floor((b.z - r) / CELL); j <= Math.floor((b.z + r) / CELL); j++) { const k = `${i},${j}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(b); }
  }
  for (const r of roads) if (r.width >= STREET) for (let i = 1; i < r.points.length; i++) {
    const a = r.points[i - 1], b = r.points[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2));
    for (let s = 0; s < n; s++) {
      const x = a.x + ((b.x - a.x) * s) / n, z = a.z + ((b.z - a.z) * s) / n;
      for (const q of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
        const dx = x - q.x, dz = z - q.z, c = Math.cos(q.yaw), e = Math.sin(q.yaw);
        if (Math.abs(dx * c - dz * e) >= q.w / 2 || Math.abs(dx * e + dz * c) >= q.d / 2) continue;
        const k = (count.get(q) ?? 0) + 1; count.set(q, k); if (k > 1) out.add(q);
      }
    }
  }
  return out;
}

/**
 * What stops a bicycle in the city: the buildings that are drawn. The map keeps a building as one box, so the box of a house with a
 * courtyard or an arch may lie over a real street; a street always stays open, as if it ran through an archway.
 * Tiles come and go while riding, each with everything it brought. All places are in metres from the centre of the city.
 */
export class CitySolids {
  private readonly tiles = new Map<string, Map<string, Cell>>();

  /** What moves: the cars that drive, near the rider. Put in anew every frame. */
  private moving: Box[] = [];
  /** How much more room than a bicycle the rider takes: half a metre in a car. */
  pad = 0;
  setMoving(list: readonly { x: number; z: number; yaw: number; w: number; d: number; h: number }[]): void {
    this.moving = list.map((b) => ({ post: true, lo: 0, hi: b.h, x: b.x, z: b.z, cos: Math.cos(b.yaw), sin: Math.sin(b.yaw), hw: b.w / 2 + BODY, hd: b.d / 2 + BODY }));
  }
  /** Takes away a thing that stood here: a parked car that drives off. */
  take(x: number, z: number): void { for (const t of this.tiles.values()) for (const c of t.values()) if (c.boxes.some((b) => b.post && Math.hypot(b.x - x, b.z - z) < 0.05)) c.boxes = c.boxes.filter((b) => !b.post || Math.hypot(b.x - x, b.z - z) >= 0.05); }

  add(key: string, buildings: readonly BuildingTile[], roads: readonly RoadTile[], ox: number, oz: number, posts: readonly Pick<BuildingTile, 'x' | 'z' | 'w' | 'd' | 'yaw' | 'h'>[] = [], raised: readonly BuildingTile[] = []): void {
    const cells = new Map<string, Cell>();
    const put = (x0: number, z0: number, x1: number, z1: number, f: (c: Cell) => void) => {
      for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const k = `${i},${j}`; let c = cells.get(k);
        if (!c) cells.set(k, c = { boxes: [], streets: [] });
        f(c);
      }
    };
    for (const [list, post, lo] of [[buildings, false, 0], [posts, true, 0], [raised, false, ARCH]] as const) for (const b of list) {
      const box = { post, lo, hi: b.h, x: ox + b.x, z: oz + b.z, cos: Math.cos(b.yaw), sin: Math.sin(b.yaw), hw: b.w / 2 + BODY, hd: b.d / 2 + BODY }, r = Math.hypot(box.hw, box.hd);
      put(box.x - r, box.z - r, box.x + r, box.z + r, (c) => c.boxes.push(box));
    }
    for (const r of roads) if (r.width >= STREET) for (let i = 1; i < r.points.length; i++) {
      const a = r.points[i - 1], b = r.points[i], half = r.width / 2, s = { ax: ox + a.x, az: oz + a.z, bx: ox + b.x, bz: oz + b.z, half };
      put(Math.min(s.ax, s.bx) - half - PAVEMENT, Math.min(s.az, s.bz) - half - PAVEMENT, Math.max(s.ax, s.bx) + half + PAVEMENT, Math.max(s.az, s.bz) + half + PAVEMENT, (c) => c.streets.push(s));
    }
    this.tiles.set(key, cells);
  }
  remove(key: string): void { this.tiles.delete(key); }
  clear(): void { this.tiles.clear(); }

  /** What a rider at this place and height would be inside; down on a street only things that stand in it count. */
  private hits(x: number, z: number, y: number, posts: boolean): Box[] {
    const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, out: Box[] = [], p = this.pad;
    const test = (b: Box) => {
      if ((b.post && !posts) || y > b.hi - EDGE || y + TALL < b.lo) return;
      const dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx * b.cos - dz * b.sin) < b.hw + p && Math.abs(dx * b.sin + dz * b.cos) < b.hd + p) out.push(b);
    };
    for (const t of this.tiles.values()) for (const b of t.get(k)?.boxes ?? []) test(b);
    for (const b of this.moving) test(b);
    if (out.length && y < ARCH) for (const t of this.tiles.values()) for (const s of t.get(k)?.streets ?? []) { const p = onto(s, x, z); if (Math.hypot(p.x - x, p.z - z) < s.half) return out.filter((b) => b.post); }
    return out;
  }
  free(x: number, z: number, y = 0, posts = true): boolean { return !this.hits(x, z, y, posts).length; }
  /** The highest roof at this spot that is not above `under`; 0 where there is only ground. */
  roof(x: number, z: number, under = Infinity): number {
    const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; let best = 0;
    for (const t of this.tiles.values()) for (const b of t.get(k)?.boxes ?? []) {
      if (b.post || b.hi <= best || b.hi > under) continue;
      const dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx * b.cos - dz * b.sin) < b.hw - BODY && Math.abs(dx * b.sin + dz * b.cos) < b.hd - BODY) best = b.hi;
    }
    return best;
  }
  /** The nearest free ground within a few metres, for a rider who came to rest inside something; null when there is none. */
  nearby(x: number, z: number, y = 0): Spot | null {
    for (let r = 0.5; r <= 8; r += 0.5) for (let a = 0; a < 16; a++) { const p = { x: x + Math.sin((a * Math.PI) / 8) * r, z: z + Math.cos((a * Math.PI) / 8) * r }; if (this.free(p.x, p.z, y)) return p; }
    return null;
  }
  /** Whether this spot is on a raised pavement: beside a car road and on no other one. */
  pavement(x: number, z: number): boolean {
    const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; let on = false;
    for (const t of this.tiles.values()) for (const s of t.get(k)?.streets ?? []) {
      if (s.half * 2 < CAR_ROAD) continue;
      const p = onto(s, x, z), d = Math.hypot(p.x - x, p.z - z);
      if (d < s.half) return false;
      if (d < s.half + PAVEMENT) on = true;
    }
    return on;
  }
  /** A house at this spot, whatever else stands there: the lens must not go into it. */
  wall(x: number, z: number, y = 0): boolean { return !this.free(x, z, y, false); }

  /** Goes from `at` by (dx, dz). A wall lets through only the part of the step that runs along it. Never ends inside a building it was not in. */
  move(at: Spot, dx: number, dz: number, y = 0, posts = true): Spot {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / STEP)), sx = dx / n, sz = dz / n;
    let { x, z } = at;
    for (let i = 0; i < n; i++) {
      const walls = this.hits(x + sx, z + sz, y, posts);
      if (!walls.length) { x += sx; z += sz; continue; }
      let best = 0, bx = x, bz = z;
      for (const w of walls) for (const [ux, uz] of [[w.cos, -w.sin], [w.sin, w.cos]]) {
        const t = sx * ux + sz * uz;
        if (Math.abs(t) > best && this.free(x + ux * t, z + uz * t, y, posts)) { best = Math.abs(t); bx = x + ux * t; bz = z + uz * t; }
      }
      if (!best) break;
      x = bx; z = bz;
    }
    return { x, z };
  }

  /** The nearest place in the middle of a street, for a rider who turned up inside a building; null while no street is loaded. */
  street(x: number, z: number): Spot | null {
    let best: Spot | null = null, d = Infinity;
    for (const t of this.tiles.values()) for (const c of t.values()) for (const s of c.streets) {
      const p = onto(s, x, z), e = Math.hypot(p.x - x, p.z - z);
      if (e < d) { d = e; best = p; }
    }
    return best;
  }
}
