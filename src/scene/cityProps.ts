/**
 * What stands on the city's pavements: the very trees, lamps, benches and cars of the bar's street (src/scene/street.ts), from the same pack.
 * Places are worked out once per tile and never change. Near the rider the real models are drawn; farther off a tree and a lamp are a few flat facets
 * in the same colours, and the small things are left out.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pack } from '../models/pack';
import { ownSpot, type BuildingTile, type OsmTile, type RoadTile } from '../game/osmTile';
import { isMount, kindIn, rideKey } from './cityMounts';
import { kindOf } from './vehicles';
import { vehicleShape } from './vehicleShapes';
import { CAR_ROAD_MIN_W, distTo, KERB_W, PAVE_W, PAVE_Y, walk } from './cityStreet';

export interface Prop { key: string; x: number; y: number; z: number; yaw: number }
/** Steps between two things on a pavement, how far a car road must be wide for parked cars, and how much room a thing needs from a wall. */
const SLOT = 4.5, PARKING_W = 9, WALL = 0.5;
/** What stands by the kerb, slot after slot: the rhythm of the bar's street. `null` leaves the pavement open, `ride` is a vehicle to take: one of the four of the season, as at the bar's stops. */
const KERB: (string | null)[] = ['street-tree', 'street-bench', 'street-tree', 'street-lamp', 'street-tree', 'ash-urn', 'street-tree', 'ride', 'street-tree', 'street-lamp', 'street-tree', 'planter-box', 'street-tree', 'ride', 'street-tree', 'street-lamp', 'street-tree', 'flower-stand', 'street-tree', null, 'street-tree', 'street-lamp', 'street-tree', 'info-pillar'];
/** Parked cars; after the colon, the paint (see PAINT). */
const CARS = ['passenger-car', 'passenger-car:white', 'taxi-cab', 'passenger-car:blue', 'delivery-van', 'passenger-car:grey', 'passenger-car:green'];
const PAINT: Record<string, string> = { plain: '#ffffff', white: '#e8e4da', blue: '#3f5f8a', grey: '#6f757b', green: '#2f5d50' };
/** The colour a car has from afar. */
const FAR_PAINT: Record<string, string> = { 'passenger-car': '#c8372d', 'taxi-cab': '#e8b722', 'delivery-van': '#e8e4da' };
/** The paint of a car, as a colour. */
export const paintOf = (key: string): string => { const [k, paint] = key.split(':'); return PAINT[paint ?? ''] ?? FAR_PAINT[k]; };
/** The room each thing takes, for the bicycle that runs into it: width, depth, height. */
const TAKES: Record<string, [number, number, number]> = {
  'street-tree': [0.35, 0.35, 5.5], 'street-lamp': [0.25, 0.25, 8], 'street-bench': [1.8, 0.5, 1], 'planter-box': [1.6, 0.6, 1], 'info-pillar': [1.1, 1.1, 3], 'ash-urn': [0.3, 0.3, 0.7], 'flower-stand': [1.4, 0.7, 1.4], 'passenger-car': [1.9, 4.6, 1.5], 'taxi-cab': [1.9, 4.6, 1.8], 'delivery-van': [2.2, 5.5, 2.6],
};

const inside = (b: BuildingTile, x: number, z: number, pad: number): boolean => {
  const dx = x - b.x, dz = z - b.z, c = Math.cos(b.yaw), s = Math.sin(b.yaw);
  return Math.abs(dx * c - dz * s) < b.w / 2 + pad && Math.abs(dx * s + dz * c) < b.d / 2 + pad;
};

export function placeProps(tile: Pick<OsmTile, 'roads' | 'buildings'>): Prop[] {
  const out: Prop[] = [], cars = tile.roads.filter((r) => r.width >= CAR_ROAD_MIN_W && r.points.length >= 2);
  const clear = (x: number, z: number, self: RoadTile, pad: number, off = 0) => !tile.buildings.some((b) => Math.abs(b.x - x) + Math.abs(b.z - z) < b.w + b.d + 4 && inside(b, x, z, WALL + pad))
    && !cars.some((r) => r !== self && distTo({ x, z }, r.points) < r.width / 2 + 0.6 + pad) && (!off || distTo({ x, z }, self.points) >= off);
  for (const [n, r] of cars.entries()) for (const side of [1, -1]) {
    const half = r.width / 2;
    for (const [i, s] of walk(r.points, SLOT).entries()) {
      if (!ownSpot(s.x, s.z)) continue;
      const px = -s.dz * side, pz = s.dx * side, slot = i + n * 7 + (side > 0 ? 0 : 9), key = KERB[slot % KERB.length];
      if (key) {
        // Trees, lamps and urns line the kerb; what people use stands back from it and faces the road.
        const o = half + KERB_W + (key === 'street-tree' ? 0.6 : key === 'street-lamp' ? 0.3 : key === 'info-pillar' ? 1.1 : key === 'ash-urn' ? 0.5 : PAVE_W - 0.8), x = s.x + px * o, z = s.z + pz * o;
        const face = Math.atan2(-px, -pz);
        if (clear(x, z, r, 0, half + KERB_W)) out.push({ key: key === 'ride' ? rideKey(kindOf(Math.floor(slot / 6) + n)) : key, x, y: PAVE_Y, z, yaw: key === 'street-tree' ? slot * 2.4 : face });
      }
      // A parked car every now and then, on the right of its own way, off the crossings.
      if (r.width >= PARKING_W && slot % 4 === 1 && (slot * 13) % 5 < 3) {
        const o = half - 1.25, x = s.x + px * o, z = s.z + pz * o;
        // Room to drive off: none stands close to another, nor to the edge of the tile, where the next one puts its own.
        if (ownSpot(x, z, 4.5) && !out.some((p) => isCar(p.key) && Math.hypot(p.x - x, p.z - z) < 9) && clear(x, z, r, 4) && clear(x + s.dx * 3, z + s.dz * 3, r, 4) && clear(x - s.dx * 3, z - s.dz * 3, r, 4)) out.push({ key: CARS[(slot * 5 + n) % CARS.length], x, y: 0.02, z, yaw: Math.atan2(s.dx * side, s.dz * side) });
      }
    }
  }
  return out;
}
/** The same things as boxes on the ground, for collisions. */
export const propSolids = (props: readonly Prop[]): Pick<BuildingTile, 'x' | 'z' | 'w' | 'd' | 'yaw' | 'h'>[] => props.flatMap((p) => { const t = TAKES[p.key.split(':')[0]]; return t ? [{ x: p.x, z: p.z, w: t[0], d: t[1], h: t[2], yaw: p.yaw }] : []; });

/** How far the real models reach and the simple ones after them, in metres, and how far the rider goes before they are dealt out again. */
export const PROP_REACH = { high: 70, low: 42, far: 300 };
const AGAIN = 6, NEAR_CAP = 90, FAR_CAP = 420;
const isCar = (key: string): boolean => key.split(':')[0] in FAR_PAINT, hasFar = (key: string): boolean => key === 'street-tree' || key === 'street-lamp' || isCar(key);
/** Cars have the most facets, so their real models end sooner. */
const reachOf = (key: string, reach: number): number => (isCar(key) ? reach * 0.5 : reach);

export const propMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const tinted = (g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry => {
  const f = g.index ? g.toNonIndexed() : g, n = f.getAttribute('position').count, c = new THREE.Color(hex), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  f.deleteAttribute('uv'); f.setAttribute('color', new THREE.BufferAttribute(a, 3)); return f;
};
/** The bar's model, with snow on the leaves in winter and the car in its paint. */
function model(pack: Pack, key: string, winter: boolean): THREE.BufferGeometry {
  const ride = kindIn(key); if (ride) return vehicleShape(pack, ride).clone(); // the bar's street keeps its own
  const [k, paint] = key.split(':'), c = PAINT[paint ?? ''];
  return pack.asset(k, c ? { paint: c, paintA: c, paintB: c, roofP: c, lip: c, groove: c, grime: '#3a3a3a' } : winter ? { leafA: '#f1f6fa', leafB: '#d8e3ec' } : {});
}
function simple(key: string, winter: boolean): THREE.BufferGeometry {
  if (isCar(key)) {
    const [k, paint] = key.split(':'), hex = PAINT[paint ?? ''] ?? FAR_PAINT[k], van = k === 'delivery-van';
    return mergeGeometries([tinted(new THREE.BoxGeometry(1.8, van ? 1.5 : 0.7, van ? 5.4 : 4.5).translate(0, van ? 1.1 : 0.6, 0), hex), tinted(new THREE.BoxGeometry(1.5, van ? 0.6 : 0.5, van ? 4.6 : 2.2).translate(0, van ? 2.1 : 1.2, -0.2), van ? hex : '#4a6670'), tinted(new THREE.BoxGeometry(1.82, 0.4, 3.4).translate(0, 0.25, 0), '#26282b')]);
  }
  return mergeGeometries(key === 'street-tree' ? [
    tinted(new THREE.CylinderGeometry(0.1, 0.14, 2.8, 4, 1, true).translate(0, 1.4, 0), '#7a4f2c'),
    tinted(new THREE.IcosahedronGeometry(1.45, 0).scale(1, 0.95, 1).translate(0, 3.6, 0), winter ? '#f1f6fa' : '#6f9a3c'),
    tinted(new THREE.IcosahedronGeometry(1.05, 0).translate(0.15, 4.95, 0.1), winter ? '#d8e3ec' : '#7dab45'),
  ] : [
    tinted(new THREE.CylinderGeometry(0.06, 0.09, 8, 4, 1, true).translate(0, 4, 0), '#2b2e33'),
    tinted(new THREE.BoxGeometry(0.1, 0.1, 2).translate(0, 7.9, 1), '#2b2e33'),
  ]);
}

/** A car that drives, with the dark patch under it that a shadow would be: the sun's shadows are not drawn anew for it. */
export function carShape(pack: Pack | null, key: string): THREE.BufferGeometry {
  const g = pack ? model(pack, key, false) : simple(key, false), long = key === 'delivery-van' ? 5.7 : 4.7, under = tinted(new THREE.PlaneGeometry(2, long).rotateX(-Math.PI / 2).translate(0, 0.02, 0), '#15181b');
  const flat = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(flat.attributes)) if (!under.getAttribute(n)) flat.deleteAttribute(n);
  return mergeGeometries([flat, under]) ?? flat;
}
/** The thing itself, for the player who rides it. */
export const mountShape = (pack: Pack | null, key: string): THREE.BufferGeometry => (pack ? model(pack, key, false) : simple(isCar(key) ? key : 'passenger-car', false));

/** How near the player must stand to get onto something: its middle, in metres. */
const REACH = { car: 3.3, ride: 1.9 }, LEFT = 'left', LEFT_MAX = 10;

export class CityProps {
  /** Parked things somebody drove off with: they are not back when their tile is. */
  private readonly gone = new Set<string>();
  readonly root = new THREE.Group();
  private readonly tiles = new Map<string, Prop[]>();
  private readonly near = new Map<string, THREE.InstancedMesh>();
  private readonly far = new Map<string, THREE.InstancedMesh>();
  private at = { x: Infinity, z: 0 };
  private stale = true;
  constructor(private readonly pack: Pack | null, private readonly winter: boolean, private readonly reach: number) {}

  private name(p: { x: number; z: number }): string { return `${p.x.toFixed(1)} ${p.z.toFixed(1)}`; }
  /** @returns those of them that are still there, in the tile's own metres. */
  add(tile: string, props: readonly Prop[], ox: number, oz: number): Prop[] {
    const here = props.filter((p) => !this.gone.has(this.name({ x: p.x + ox, z: p.z + oz })));
    this.tiles.set(tile, here.map((p) => ({ ...p, x: p.x + ox, z: p.z + oz }))); this.stale = true; return here;
  }
  /** The nearest thing to get onto, within a step or two. */
  nearest(x: number, z: number): Prop | null {
    let best: Prop | null = null, d = Infinity;
    for (const t of this.tiles.values()) for (const p of t) { if (Math.abs(p.x - x) > 4 || Math.abs(p.z - z) > 4 || !isMount(p.key)) continue; const n = Math.hypot(p.x - x, p.z - z) / (isCar(p.key) ? REACH.car : REACH.ride); if (n < 1 && n < d) { d = n; best = p; } }
    return best;
  }
  /** Somebody gets onto it: it stands here no more. */
  take(p: Prop): void { for (const [k, t] of this.tiles) if (t.includes(p)) { this.tiles.set(k, t.filter((o) => o !== p)); if (k !== LEFT) this.gone.add(this.name(p)); } this.stale = true; }
  /** It is left here for later; of many left behind the oldest goes. */
  leave(p: Prop): void { this.tiles.set(LEFT, [...(this.tiles.get(LEFT) ?? []), p].slice(-LEFT_MAX)); this.stale = true; }
  /** The cars left in the street, which stop a rider as parked ones do. */
  get left(): Prop[] { return (this.tiles.get(LEFT) ?? []).filter((p) => isCar(p.key)); }
  remove(tile: string): void { if (this.tiles.delete(tile)) this.stale = true; }

  private mesh(list: Map<string, THREE.InstancedMesh>, key: string, cap: number, make: () => THREE.BufferGeometry): THREE.InstancedMesh {
    let m = list.get(key);
    if (!m) {
      m = new THREE.InstancedMesh(make(), propMat, cap); m.frustumCulled = false; m.count = 0;
      m.castShadow = m.receiveShadow = list === this.near; list.set(key, m); this.root.add(m);
    }
    return m;
  }
  /** Deals the models out to the places nearest to the rider. @returns true when something changed. */
  update(x: number, z: number): boolean {
    if (!this.stale && Math.hypot(x - this.at.x, z - this.at.z) < AGAIN) return false;
    this.stale = false; this.at = { x, z };
    const all: [number, Prop][] = [];
    for (const t of this.tiles.values()) for (const p of t) { const d = Math.hypot(p.x - x, p.z - z); if (d < PROP_REACH.far) all.push([d, p]); }
    all.sort((a, b) => a[0] - b[0]);
    for (const m of [...this.near.values(), ...this.far.values()]) m.count = 0;
    for (const [d, p] of all) {
      const real = this.pack && d < reachOf(p.key, this.reach);
      if (!real && (!hasFar(p.key) || (isCar(p.key) && d > 170))) continue;
      let m = real ? this.mesh(this.near, p.key, NEAR_CAP, () => model(this.pack!, p.key, this.winter)) : this.mesh(this.far, p.key, FAR_CAP, () => simple(p.key, this.winter));
      if (real && m.count >= NEAR_CAP && hasFar(p.key)) m = this.mesh(this.far, p.key, FAR_CAP, () => simple(p.key, this.winter));
      if (m.count >= m.instanceMatrix.count) continue;
      _m.makeRotationY(p.yaw).setPosition(p.x, p.y, p.z); m.setMatrixAt(m.count++, _m); m.instanceMatrix.needsUpdate = true;
    }
    return true;
  }
  dispose(): void { for (const m of [...this.near.values(), ...this.far.values()]) { m.geometry.dispose(); m.dispose(); } this.near.clear(); this.far.clear(); this.tiles.clear(); this.root.clear(); }
}
const _m = new THREE.Matrix4();
