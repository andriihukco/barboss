/**
 * The house models of the bar's street along the streets of the city. A model is cut into a ground floor, an upper floor and a cornice, and these are
 * stacked up to the height the map gives and set side by side along every wall that looks onto a car road. Only near the rider; farther off the painted
 * walls of cityFacade.ts, in the same colours, stand alone.
 */
import * as THREE from 'three';
import type { Pack } from '../models/pack';
import type { BuildingTile, RoadTile } from '../game/osmTile';
import { propMat } from './cityProps';
import { distTo } from './cityStreet';
import { styleOf, WALLS } from './cityFacade';

/** One stretch of a wall as wide as a model: its middle on the ground, the way it faces, its stretch sideways and upwards, how many upper floors. */
export interface House { x: number; z: number; yaw: number; sx: number; sy: number; floors: number; wall: number; shop: boolean }
/** The models: 6 m wide, the ground floor up to GROUND, a storey of FLOOR, a cornice of TOP. Their front stands OUT before the painted wall, so deep windows are not behind it. */
const WIDE = 6, GROUND = 3.45, FLOOR = 3.05, TOP = 0.6, OUT = 0.3;
const CAR_ROAD = 5, LOOKS = 14, SHORT = 4, ROOM = 1;

export function placeHouses(buildings: readonly BuildingTile[], raised: ReadonlySet<BuildingTile>, roads: readonly RoadTile[], ox: number, oz: number): House[] {
  const out: House[] = [], cars = roads.filter((r) => r.width >= CAR_ROAD && r.points.length >= 2);
  for (const b of buildings) {
    const style = styleOf(b, ox, oz), floors = Math.round((b.h - GROUND - TOP) / FLOOR);
    if (raised.has(b) || !style.shop || floors < 0) continue;
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw), sy = b.h / (GROUND + TOP + floors * FLOOR), near = cars.filter((r) => distTo(b, r.points) < Math.hypot(b.w, b.d) / 2 + r.width / 2 + LOOKS);
    if (!near.length) continue;
    for (const [ou, ov, len, half] of [[0, 1, b.w, b.d / 2], [0, -1, b.w, b.d / 2], [1, 0, b.d, b.w / 2], [-1, 0, b.d, b.w / 2]]) {
      if (len < SHORT) continue;
      const n = Math.max(1, Math.round(len / WIDE)), step = len / n;
      for (let i = 0; i < n; i++) {
        const along = (i + 0.5) * step - len / 2, u = ou * half + Math.abs(ov) * along, v = ov * half + Math.abs(ou) * along;
        const at = (k: number) => ({ x: b.x + (u + ou * k) * c + (v + ov * k) * s, z: b.z - (u + ou * k) * s + (v + ov * k) * c });
        const front = at(2);
        // It looks onto a car road that leaves room for the steps, and no neighbour stands against it.
        if (!near.some((r) => distTo(front, r.points) < r.width / 2 + LOOKS) || near.some((r) => distTo(at(0), r.points) < r.width / 2 + ROOM)) continue;
        if (buildings.some((o) => { if (o === b || Math.abs(o.x - front.x) + Math.abs(o.z - front.z) > o.w + o.d) return false; const dx = front.x - o.x, dz = front.z - o.z, e = Math.cos(o.yaw), f = Math.sin(o.yaw); return Math.abs(dx * e - dz * f) < o.w / 2 && Math.abs(dx * f + dz * e) < o.d / 2; })) continue;
        const p = at(OUT);
        out.push({ x: p.x, z: p.z, yaw: Math.atan2(ou * c + ov * s, -ou * s + ov * c), sx: step / WIDE, sy, floors, wall: style.wall, shop: (i + style.wall) % 3 === 0 });
      }
    }
  }
  return out;
}

/** The part of a model between two heights and in front of the painted wall, moved down to start at 0. Triangles across a cut are cut too. */
export function slice(g: THREE.BufferGeometry, y0: number, y1: number, z0: number): THREE.BufferGeometry {
  const f = g.index ? g.toNonIndexed() : g, names = ['position', 'normal', 'color'] as const, src = names.map((n) => f.getAttribute(n)), out: number[][] = [[], [], []];
  const planes: [axis: number, at: number, sign: number][] = [[1, y0, 1], [1, y1, -1], [2, z0, 1]];
  for (let t = 0; t < src[0].count; t += 3) {
    let poly = [0, 1, 2].map((k) => src.flatMap((a) => [a.getX(t + k), a.getY(t + k), a.getZ(t + k)]));
    for (const [axis, at, sign] of planes) {
      const next: number[][] = [];
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length], a = (p[axis] - at) * sign, b = (q[axis] - at) * sign;
        if (a >= 0) next.push(p);
        if (a * b < 0) next.push(p.map((v, k) => v + ((q[k] - v) * a) / (a - b)));
      }
      poly = next;
      if (poly.length < 3) break;
    }
    for (let i = 1; i + 1 < poly.length; i++) for (const v of [poly[0], poly[i], poly[i + 1]]) { out[0].push(v[0], v[1] - y0, v[2]); out[1].push(v[3], v[4], v[5]); out[2].push(v[6], v[7], v[8]); }
  }
  const r = new THREE.BufferGeometry();
  names.forEach((n, i) => r.setAttribute(n, new THREE.Float32BufferAttribute(out[i], 3)));
  return r;
}

export const HOUSE_REACH = { high: 48, low: 30 };
const AGAIN = 6, CAP = { ground: 80, floor: 420, top: 160 };
export class CityHouses {
  readonly root = new THREE.Group();
  private readonly tiles = new Map<string, House[]>();
  private readonly meshes = new Map<string, THREE.InstancedMesh>();
  private at = { x: Infinity, z: 0 };
  private stale = true;
  constructor(private readonly pack: Pack | null, private readonly reach: number) {}
  add(tile: string, houses: readonly House[], ox: number, oz: number): void { this.tiles.set(tile, houses.map((h) => ({ ...h, x: h.x + ox, z: h.z + oz }))); this.stale = true; }
  remove(tile: string): void { if (this.tiles.delete(tile)) this.stale = true; }

  private mesh(part: keyof typeof CAP, h: House): THREE.InstancedMesh {
    const key = `${part}:${h.shop ? 'shop' : h.wall}`;
    let m = this.meshes.get(key);
    if (!m) {
      const g = this.pack!.asset(h.shop ? 'shopfront-building' : 'apartment-building', h.shop ? {} : WALLS[h.wall].tint), full = GROUND + 2 * FLOOR;
      const [a, b] = part === 'ground' ? [0, GROUND] : part === 'floor' ? [GROUND, GROUND + FLOOR] : [full, 10.3];
      m = new THREE.InstancedMesh(slice(g, a, b, -OUT + 0.02), propMat, CAP[part]);
      m.frustumCulled = false; m.receiveShadow = true; m.count = 0; this.meshes.set(key, m); this.root.add(m);
    }
    return m;
  }
  update(x: number, z: number): void {
    if (!this.pack || (!this.stale && Math.hypot(x - this.at.x, z - this.at.z) < AGAIN)) return;
    this.stale = false; this.at = { x, z };
    const all: [number, House][] = [];
    for (const t of this.tiles.values()) for (const h of t) { const d = Math.hypot(h.x - x, h.z - z); if (d < this.reach) all.push([d, h]); }
    all.sort((a, b) => a[0] - b[0]);
    for (const m of this.meshes.values()) m.count = 0;
    const put = (part: keyof typeof CAP, h: House, y: number) => {
      const m = this.mesh(part, h);
      if (m.count >= CAP[part]) return;
      _m.compose(_p.set(h.x, y, h.z), _q.setFromAxisAngle(UP, h.yaw), _s.set(h.sx, h.sy, 1)); m.setMatrixAt(m.count++, _m); m.instanceMatrix.needsUpdate = true;
    };
    for (const [, h] of all) {
      put('ground', h, 0);
      for (let i = 0; i < h.floors; i++) put('floor', h, (GROUND + i * FLOOR) * h.sy);
      put('top', h, (GROUND + h.floors * FLOOR) * h.sy);
    }
  }
  dispose(): void { for (const m of this.meshes.values()) { m.geometry.dispose(); m.dispose(); } this.meshes.clear(); this.tiles.clear(); this.root.clear(); }
}
const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
