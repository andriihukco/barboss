import { isCocktail, type Beverage, type Reward } from './content';

export interface Mix { base: string | null; mixer: string | null; garnish: string | null }
export function judgeMix(c: Beverage, m: Mix): Reward | null {
  // Anything but a cocktail is one choice (the right tap, bottle or button, sent as `base`) and pays as a simple serve.
  if (!isCocktail(c)) return m.base === c.name ? 'serve_ok' : null;
  const hits = +(m.base === c.base) + +(m.mixer === c.mixer) + +(m.garnish === c.garnish);
  return hits === 3 ? 'serve_perfect' : hits === 2 ? 'serve_ok' : null;
}

export type Cell = 'X' | 'O' | null;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export function winner(b: readonly Cell[]): 'X' | 'O' | 'draw' | null {
  for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  return b.every(Boolean) ? 'draw' : null;
}
/** Plays well but not perfectly, so the player can win. */
export function npcMove(b: readonly Cell[], rnd = Math.random): number {
  const free = b.flatMap((c, i) => (c ? [] : [i]));
  for (const mark of ['O', 'X'] as const) for (const i of free) {
    const n = [...b]; n[i] = mark;
    if (winner(n) === mark && (mark === 'O' || rnd() < 0.8)) return i;
  }
  return free[Math.floor(rnd() * free.length)] ?? -1;
}

export type Need = 'thirst' | 'energy' | 'fun' | 'social' | 'health';
export type Needs = Record<Need, number>;
const DECAY: Needs = { thirst: 0.16, energy: 0.08, fun: 0.13, social: 0.11, health: 0 };
export function decayNeeds(n: Needs, seconds: number): Needs {
  const out = { ...n };
  for (const k of Object.keys(out) as Need[]) out[k] = Math.max(0, out[k] - DECAY[k] * seconds);
  return out;
}
export function addNeeds(n: Needs, d: Partial<Needs>): Needs {
  const out = { ...n };
  for (const k of Object.keys(d) as Need[]) out[k] = Math.min(100, Math.max(0, out[k] + d[k]!));
  return out;
}
export const mood = (n: Needs) => (n.thirst + n.energy + n.fun + n.social + n.health) / 5;

// ---- pathfinding on a 0.25 m grid ----
export interface Rect { x: number; z: number; w: number; d: number }
export interface Point { x: number; z: number }
const C = 0.25;
export class NavGrid {
  readonly nx: number; readonly nz: number; private blocked: Uint8Array;
  /** `wall`, when given, says what else is blocked (the maze's walls, worked out from its seed); `pockets` false keeps every free area. */
  constructor(private x0: number, private x1: number, private z0: number, private z1: number, rects: Rect[], pad = 0.2, opts: { wall?: (x: number, z: number) => boolean; pockets?: boolean } = {}) {
    this.nx = Math.round((x1 - x0) / C); this.nz = Math.round((z1 - z0) / C);
    this.blocked = new Uint8Array(this.nx * this.nz);
    for (let i = 0; i < this.blocked.length; i++) {
      const p = this.center(i);
      if (p.x < x0 + 0.3 || p.x > x1 - 0.3 || p.z < z0 + 0.3 || p.z > z1 - 0.3 || rects.some((r) => Math.abs(p.x - r.x) < r.w / 2 + pad && Math.abs(p.z - r.z) < r.d / 2 + pad) || opts.wall?.(p.x, p.z)) this.blocked[i] = 1;
    }
    if (opts.pockets !== false) this.closePockets();
  }
  /** Keeps only the largest connected area, so nobody is sent into a gap between tables. */
  private closePockets(): void {
    const group = new Int32Array(this.blocked.length), sizes = [0];
    for (let i = 0; i < group.length; i++) {
      if (this.blocked[i] || group[i]) continue;
      const id = sizes.length, todo = [i]; let n = 0;
      group[i] = id;
      while (todo.length) {
        const c = todo.pop()!, x = c % this.nx; n++;
        for (const k of [x > 0 ? c - 1 : -1, x < this.nx - 1 ? c + 1 : -1, c - this.nx, c + this.nx]) if (k >= 0 && k < group.length && !this.blocked[k] && !group[k]) { group[k] = id; todo.push(k); }
      }
      sizes.push(n);
    }
    const best = sizes.indexOf(Math.max(...sizes));
    for (let i = 0; i < group.length; i++) if (group[i] !== best) this.blocked[i] = 1;
  }
  private center(i: number): Point { return { x: ((i % this.nx) + 0.5) * C + this.x0, z: (Math.floor(i / this.nx) + 0.5) * C + this.z0 }; }
  isFree(x: number, z: number): boolean {
    const gx = Math.floor((x - this.x0) / C), gz = Math.floor((z - this.z0) / C);
    return gx >= 0 && gz >= 0 && gx < this.nx && gz < this.nz && !this.blocked[gx + gz * this.nx];
  }
  isLineFree(a: Point, b: Point): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      const gx = Math.floor((x - this.x0) / C), gz = Math.floor((z - this.z0) / C);
      if (gx < 0 || gz < 0 || gx >= this.nx || gz >= this.nz || this.blocked[gx + gz * this.nx]) return false;
    }
    return true;
  }
  /** The direction in which the world ends at this point, or null. `m` is the distance kept from the end. */
  edge(x: number, z: number, m = 0.3): number | null { return x > this.x1 - m ? Math.PI / 2 : x < this.x0 + m ? -Math.PI / 2 : z > this.z1 - m ? 0 : null; }
  private nearest(p: Point): number {
    const gx = Math.floor((p.x - this.x0) / C), gz = Math.floor((p.z - this.z0) / C);
    let best = -1, bd = Infinity;
    for (let r = 0; r < Math.max(this.nx, this.nz); r++) {
      for (let z = gz - r; z <= gz + r; z++) for (let x = gx - r; x <= gx + r; x += z === gz - r || z === gz + r ? 1 : Math.max(1, 2 * r)) {
        if (x < 0 || z < 0 || x >= this.nx || z >= this.nz || this.blocked[x + z * this.nx]) continue;
        const c = this.center(x + z * this.nx), d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2;
        if (d < bd) { bd = d; best = x + z * this.nx; }
      }
      if (best >= 0 && r * C > Math.sqrt(bd)) break;
    }
    return best;
  }
  /** A*; returns waypoints ending at the closest walkable cell, or [] if unreachable. */
  path(from: Point, to: Point): Point[] {
    const s = this.nearest(from), g = this.nearest(to);
    if (s < 0 || g < 0) return [];
    const { nx, nz } = this, cost = new Float32Array(nx * nz).fill(Infinity), prev = new Int32Array(nx * nz).fill(-1);
    const h = (i: number) => Math.hypot((i % nx) - (g % nx), Math.floor(i / nx) - Math.floor(g / nx));
    const heap: [number, number][] = [];
    const push = (e: [number, number]) => { let i = heap.push(e) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
    const pop = () => {
      const top = heap[0], e = heap.pop()!;
      if (!heap.length) return top;
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; }
      heap[i] = e;
      return top;
    };
    cost[s] = 0; push([h(s), s]);
    while (heap.length) {
      const [f, cur] = pop();
      if (f > cost[cur] + h(cur) + 1e-3) continue;
      if (cur === g) {
        const cells = [g];
        for (let i = g; prev[i] >= 0; i = prev[i]) cells.push(prev[i]);
        return this.simplify(cells.reverse().map((i) => this.center(i)));
      }
      const x = cur % nx, z = Math.floor(cur / nx);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Z = z + dz, n = X + Z * nx;
        if ((!dx && !dz) || X < 0 || Z < 0 || X >= nx || Z >= nz || this.blocked[n]) continue;
        if (dx && dz && (this.blocked[X + z * nx] || this.blocked[x + Z * nx])) continue;
        const c = cost[cur] + Math.hypot(dx, dz);
        if (c < cost[n] - 1e-4) { cost[n] = c; prev[n] = cur; push([c + h(n), n]); }
      }
    }
    return [];
  }
  private clear(a: Point, b: Point): boolean {
    return this.isLineFree(a, b);
  }
  private simplify(p: Point[]): Point[] {
    const out: Point[] = [p[0]];
    for (let i = 0; i < p.length - 1; ) {
      let j = p.length - 1;
      while (j > i + 1 && !this.clear(p[i], p[j])) j--;
      out.push(p[j]); i = j;
    }
    return out;
  }
}
