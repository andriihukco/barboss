/**
 * The map of the whole city for the navigator: roads, houses and water made from the same OpenStreetMap tiles the city is built from, and the way along the streets.
 * Runs on the server (build, encode) and in the browser (decode, route). All places are metres from the centre of the city, x east and z south.
 */
import { RIDE_RADIUS_M, TILE_SIZE_M, type OsmTile } from './osmTile';

export interface At { x: number; z: number }
export interface MapRoad { width: number; points: At[] }
export interface MapHouse { x: number; z: number; w: number; d: number; yaw: number }
export interface CityMap { roads: MapRoad[]; water: At[][]; houses: MapHouse[] }

/** The narrowest road that is on the map and that the route uses: a street with one lane. Narrower ones are yards and paths. */
export const CAR = 3.5;
const MAGIC = 0x314d4242, Q = 4; // quarters of a metre fit the city into 16 bits

/** Roads and houses that cross the edge of a tile are in both tiles; here each is kept once. */
export function buildCityMap(tiles: Iterable<{ tz: number; tx: number; tile: OsmTile }>): CityMap {
  const roads = new Map<string, MapRoad>(), water = new Map<string, At[]>(), houses = new Map<string, MapHouse>();
  for (const { tz, tx, tile } of tiles) {
    const ox = tx * TILE_SIZE_M, oz = tz * TILE_SIZE_M, place = (p: At): At => ({ x: p.x + ox, z: p.z + oz }), key = (p: At) => `${Math.round(p.x)},${Math.round(p.z)}`;
    for (const r of tile.roads) if (r.width >= CAR) { const points = r.points.map(place), k = points.map(key).join(';'); if (!roads.has(k)) roads.set(k, { width: r.width, points }); }
    for (const w of tile.water) { const points = w.points.map(place), k = points.map(key).join(';'); if (!water.has(k)) water.set(k, points); }
    for (const b of tile.buildings) { const p = place(b), k = key(p); if (!houses.has(k)) houses.set(k, { ...p, w: b.w, d: b.d, yaw: b.yaw }); }
  }
  // Stairs, platforms and underpasses that no street leads to are only dust on a map.
  const net = new Streets([...roads.values()]), joined = (p: At) => { const s = net.snap(p); return !!s && Math.hypot(s.x - p.x, s.z - p.z) < 2; };
  return { roads: [...roads.values()].filter((r) => r.points.some(joined)), water: [...water.values()], houses: [...houses.values()] };
}

export function encodeCityMap(m: CityMap): ArrayBuffer {
  const lines = (n: number, l: At[][], extra: number) => n + l.reduce((s, p) => s + 2 + extra + p.length * 4, 0);
  const buf = new ArrayBuffer(lines(16, m.water, 0) + lines(0, m.roads.map((r) => r.points), 1) + m.houses.length * 9), v = new DataView(buf);
  let o = 0;
  const u32 = (n: number) => { v.setUint32(o, n, true); o += 4; }, u16 = (n: number) => { v.setUint16(o, n, true); o += 2; }, u8 = (n: number) => { v.setUint8(o, Math.max(0, Math.min(255, Math.round(n)))); o += 1; };
  const q = (n: number) => { v.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(n * Q))), true); o += 2; };
  u32(MAGIC); u32(m.roads.length); u32(m.water.length); u32(m.houses.length);
  for (const r of m.roads) { u16(r.points.length); u8(r.width * 4); for (const p of r.points) { q(p.x); q(p.z); } }
  for (const w of m.water) { u16(w.length); for (const p of w) { q(p.x); q(p.z); } }
  for (const h of m.houses) { q(h.x); q(h.z); u16(Math.round(h.w * Q)); u16(Math.round(h.d * Q)); u8((((h.yaw % Math.PI) + Math.PI) % Math.PI) * (255 / Math.PI)); }
  return buf;
}
export function decodeCityMap(buf: ArrayBuffer): CityMap {
  const v = new DataView(buf); let o = 0;
  const u32 = () => { o += 4; return v.getUint32(o - 4, true); }, u16 = () => { o += 2; return v.getUint16(o - 2, true); }, u8 = () => v.getUint8(o++), q = () => { o += 2; return v.getInt16(o - 2, true) / Q; };
  const line = (n: number) => Array.from({ length: n }, () => ({ x: q(), z: q() }));
  if (u32() !== MAGIC) throw new Error('not a city map');
  const nr = u32(), nw = u32(), nh = u32();
  const roads = Array.from({ length: nr }, () => { const n = u16(), width = u8() / 4; return { width, points: line(n) }; });
  const water = Array.from({ length: nw }, () => line(u16()));
  const houses = Array.from({ length: nh }, () => ({ x: q(), z: q(), w: u16() / Q, d: u16() / Q, yaw: (u8() * Math.PI) / 255 }));
  return { roads, water, houses };
}

interface Node extends At { to: { n: number; len: number; w: number }[] }
interface Edge { a: number; b: number }
const GRID = 100, CROSS = 50;

/** The streets as one net: where they meet, and the shortest way between two places. Built once for the map. */
export class Streets {
  private readonly nodes: Node[] = [];
  private readonly grid = new Map<string, Edge[]>();

  constructor(roads: readonly MapRoad[]) {
    const all: Node[] = [], ids = new Map<string, number>();
    const id = (p: At): number => { const k = `${Math.round(p.x)},${Math.round(p.z)}`; let i = ids.get(k); if (i === undefined) { i = all.length; ids.set(k, i); all.push({ x: p.x, z: p.z, to: [] }); } return i; };
    const inside = (p: At) => Math.hypot(p.x, p.z) < RIDE_RADIUS_M - 5;
    const link = (a: At, b: At, w: number) => { const m = id(a), n = id(b); if (m === n || all[m].to.some((e) => e.n === n)) return; const len = Math.hypot(a.x - b.x, a.z - b.z); all[m].to.push({ n, len, w }); all[n].to.push({ n: m, len, w }); };
    // The map has lost some of the points that two streets share. In the game all streets lie on the ground, so they meet wherever they cross, and where the end of one reaches the asphalt of another.
    interface Seg { a: At; b: At; half: number; cut: { k: number; at: At }[]; ends: At[] }
    const segs: Seg[] = [], near = new Map<string, number[]>();
    for (const r of roads) if (r.width >= CAR) for (let i = 1; i < r.points.length; i++) { const a = r.points[i - 1], b = r.points[i]; if (inside(a) && inside(b)) segs.push({ a, b, half: r.width / 2, cut: [], ends: [...(i === 1 ? [a] : []), ...(i === r.points.length - 1 ? [b] : [])] }); }
    segs.forEach((s, n) => { for (let i = Math.floor((Math.min(s.a.x, s.b.x) - 8) / CROSS); i <= Math.floor((Math.max(s.a.x, s.b.x) + 8) / CROSS); i++) for (let j = Math.floor((Math.min(s.a.z, s.b.z) - 8) / CROSS); j <= Math.floor((Math.max(s.a.z, s.b.z) + 8) / CROSS); j++) { const k = `${i},${j}`; (near.get(k) ?? near.set(k, []).get(k)!).push(n); } });
    const seen = new Set<number>();
    for (const list of near.values()) for (const m of list) for (const n of list) {
      if (m === n || seen.has(m * segs.length + n)) continue; seen.add(m * segs.length + n);
      const s = segs[m], t = segs[n], sx = s.b.x - s.a.x, sz = s.b.z - s.a.z, tx = t.b.x - t.a.x, tz = t.b.z - t.a.z, det = sx * tz - sz * tx;
      if (m < n && Math.abs(det) > 1e-6) {
        const dx = t.a.x - s.a.x, dz = t.a.z - s.a.z, k = (dx * tz - dz * tx) / det, l = (dx * sz - dz * sx) / det;
        if (k >= 0 && k <= 1 && l >= 0 && l <= 1) { const at = { x: s.a.x + sx * k, z: s.a.z + sz * k }; s.cut.push({ k, at }); t.cut.push({ k: l, at }); }
      }
      for (const e of s.ends) { const k = Math.max(0, Math.min(1, ((e.x - t.a.x) * tx + (e.z - t.a.z) * tz) / (tx * tx + tz * tz || 1))), at = { x: t.a.x + tx * k, z: t.a.z + tz * k }; if (Math.hypot(at.x - e.x, at.z - e.z) < t.half + 1) { t.cut.push({ k, at }); link(e, at, Math.min(s.half, t.half) * 2); } }
    }
    for (const s of segs) { const way = [s.a, ...s.cut.sort((p, q) => p.k - q.k).map((c) => c.at), s.b]; for (let i = 1; i < way.length; i++) link(way[i - 1], way[i], s.half * 2); }
    // Only the biggest connected part: every place on it can be reached from every other.
    const part = new Int32Array(all.length).fill(-1); let best = -1, most = 0;
    for (let s = 0; s < all.length; s++) if (part[s] < 0) {
      const stack = [s]; part[s] = s; let n = 0;
      while (stack.length) { const c = stack.pop()!; n++; for (const e of all[c].to) if (part[e.n] < 0) { part[e.n] = s; stack.push(e.n); } }
      if (n > most) { most = n; best = s; }
    }
    const now = new Map<number, number>();
    all.forEach((n, i) => { if (part[i] === best) { now.set(i, this.nodes.length); this.nodes.push(n); } });
    for (const n of this.nodes) for (const e of n.to) e.n = now.get(e.n)!;
    this.nodes.forEach((p, a) => { for (const { n: b } of p.to) if (a < b) {
      const q = this.nodes[b], edge: Edge = { a, b };
      for (let i = Math.floor(Math.min(p.x, q.x) / GRID); i <= Math.floor(Math.max(p.x, q.x) / GRID); i++) for (let j = Math.floor(Math.min(p.z, q.z) / GRID); j <= Math.floor(Math.max(p.z, q.z) / GRID); j++) { const k = `${i},${j}`; (this.grid.get(k) ?? this.grid.set(k, []).get(k)!).push(edge); }
    } });
  }
  get size(): number { return this.nodes.length; }
  node(i: number): At { return this.nodes[i]; }
  /** The places next to `i`. */
  exits(i: number): number[] { return this.nodes[i].to.map((e) => e.n); }
  /** How wide the stretch from `a` to `b` is. */
  width(a: number, b: number): number { return this.nodes[a].to.find((e) => e.n === b)?.w ?? CAR; }
  /** The stretches at least `width` wide within about `reach` metres, each once. */
  around(at: At, reach: number, width: number): Edge[] {
    const out = new Set<Edge>(), g = (n: number) => Math.floor(n / GRID);
    for (let i = g(at.x - reach); i <= g(at.x + reach); i++) for (let j = g(at.z - reach); j <= g(at.z + reach); j++) for (const e of this.grid.get(`${i},${j}`) ?? []) if (this.width(e.a, e.b) >= width) out.add(e);
    return [...out];
  }

  /** The nearest place on a street, with the stretch it lies on; null on an empty map. */
  snap(at: At): (At & Edge) | null {
    const ci = Math.floor(at.x / GRID), cj = Math.floor(at.z / GRID); let best: (At & Edge) | null = null, d = Infinity;
    for (let r = 0; r < 45 && (r - 1) * GRID < d; r++) for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
      for (const e of this.grid.get(`${i},${j}`) ?? []) {
        const a = this.nodes[e.a], b = this.nodes[e.b], dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((at.x - a.x) * dx + (at.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        const x = a.x + dx * k, z = a.z + dz * k, n = Math.hypot(x - at.x, z - at.z);
        if (n < d) { d = n; best = { x, z, a: e.a, b: e.b }; }
      }
    }
    return best;
  }

  /** The shortest way along the streets (A*), from the street nearest to `from` to the one nearest to `to`. */
  route(from: At, to: At): At[] | null {
    const s = this.snap(from), g = this.snap(to); if (!s || !g) return null;
    const dist = (p: At, q: At) => Math.hypot(p.x - q.x, p.z - q.z), N = this.nodes;
    const here = { x: s.x, z: s.z }, there = { x: g.x, z: g.z };
    if ((s.a === g.a && s.b === g.b)) return [here, there];
    const cost = new Map<number, number>(), came = new Map<number, number>(), done = new Set<number>(), heap: [number, number][] = [];
    const push = (f: number, n: number) => { heap.push([f, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = (): number => { const top = heap[0][1], last = heap.pop()!; if (heap.length) { heap[0] = last; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
    for (const n of [s.a, s.b]) { const c = dist(s, N[n]); cost.set(n, c); push(c + dist(N[n], g), n); }
    let end = -1, total = Infinity;
    while (heap.length) {
      if (heap[0][0] >= total) break;
      const n = pop(); if (done.has(n)) continue; done.add(n);
      const c = cost.get(n)!;
      if ((n === g.a || n === g.b) && c + dist(N[n], g) < total) { total = c + dist(N[n], g); end = n; }
      for (const e of N[n].to) { const k = c + e.len; if (k < (cost.get(e.n) ?? Infinity)) { cost.set(e.n, k); came.set(e.n, n); push(k + dist(N[e.n], g), e.n); } }
    }
    if (end < 0) return null;
    const way: At[] = [there]; for (let n: number | undefined = end; n !== undefined; n = came.get(n)) way.push({ x: N[n].x, z: N[n].z });
    return [...way, here].reverse();
  }
}

/** How far the rider is from a route, and how long it still is from the place on it nearest to them. */
export function along(way: readonly At[], at: At): { off: number; left: number; i: number } {
  let off = Infinity, left = 0, i = 0, rest = 0;
  for (let n = way.length - 1; n > 0; n--) {
    const a = way[n - 1], b = way[n], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), k = Math.max(0, Math.min(1, ((at.x - a.x) * dx + (at.z - a.z) * dz) / (len * len || 1)));
    const d = Math.hypot(a.x + dx * k - at.x, a.z + dz * k - at.z);
    if (d < off) { off = d; left = rest + len * (1 - k); i = n; }
    rest += len;
  }
  return { off, left, i };
}
/** A distance for the player: metres in tens, then kilometres. */
export const far = (m: number): string => (m < 995 ? `${Math.max(10, Math.round(m / 10) * 10)} м` : `${(m / 1000).toFixed(1).replace('.', ',')} км`);
