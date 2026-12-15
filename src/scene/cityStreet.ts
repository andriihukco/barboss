/**
 * Street dressing for the city ride, in the look of the bar's own street (src/scene/street.ts, src/scene/crossing.ts):
 * a dark road, a raised pavement with a lighter kerb on each side, dashes down the middle and a zebra where a side street meets a road.
 * It reads only the roads of one tile and returns plain vertex-coloured geometry; the caller merges it into the tile's road mesh.
 */
import * as THREE from 'three';
import type { RoadTile } from '../game/osmTile';

/** A road wide enough for cars gets pavements, a middle line and zebras; narrower ones are paths. */
export const CAR_ROAD_MIN_W = 5;
/** The bar street's numbers: pavement 3.2 m wide, kerb 0.2 m, a step of 0.12 m. */
export const PAVE_W = 3.2, KERB_W = 0.2, PAVE_Y = 0.14;
const ROAD_Y = 0.02;
const DASH_LEN = 1.4, DASH_GAP = 3, DASH_W = 0.12;
const ZEBRA_LEN = 3, STRIPE_D = 0.5, STRIPE_STEP = 0.95;
/** Pieces of a road are cut this long, so a pavement can stop where another road crosses. */
const PIECE = 4;

export interface StreetColours { asphalt: string; pave: string; kerb: string; dash: string; zebra: string }
export const STREET_PLAIN: StreetColours = { asphalt: '#55565a', pave: '#a49c90', kerb: '#c4bcae', dash: '#d8d2c2', zebra: '#f2efe6' };
export const STREET_SNOW: StreetColours = { asphalt: '#8b9099', pave: '#e9eef2', kerb: '#f8fafc', dash: '#c9ced6', zebra: '#ffffff' };

type P = { x: number; z: number };

/** No slabs here: a joint is drawn where the value is a whole number. */
export const NO_JOINT = 0.5;
const PLAIN = [NO_JOINT, NO_JOINT, NO_JOINT, NO_JOINT];
class Mesh {
  pos: number[] = []; nor: number[] = []; col: number[] = []; idx: number[] = []; joint: number[] = [];
  private c = new THREE.Color();
  /** A quad a-b-c-d (in order around it); wound so that it faces `up`. `joint`: metres along the pavement at each corner, where its slabs meet. */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, hex: string, up: THREE.Vector3, joint: number[] = PLAIN): void {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
    const flip = n.dot(up) < 0;
    if (flip) n.negate();
    this.c.set(hex);
    const base = this.pos.length / 3;
    for (const v of [a, b, c, d]) { this.pos.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z); this.col.push(this.c.r, this.c.g, this.c.b); }
    this.joint.push(...joint);
    if (flip) this.idx.push(base, base + 3, base + 2, base, base + 2, base + 1);
    else this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  geometry(): THREE.BufferGeometry | null {
    if (!this.idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('joint', new THREE.Float32BufferAttribute(this.joint, 1));
    g.setIndex(this.idx);
    return g;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Distance from a point to a polyline. */
export function distTo(p: P, pts: P[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
    best = Math.min(best, Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz)));
  }
  return best;
}

/** Points along a polyline every `step` metres, each with the direction of travel there and the way gone (`at`). */
export function walk(pts: P[], step: number): { x: number; z: number; dx: number; dz: number; at: number }[] {
  const out: { x: number; z: number; dx: number; dz: number; at: number }[] = [];
  let carry = step / 2, gone = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 1e-6) continue;
    const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
    for (let s = carry; s < len; s += step) out.push({ x: a.x + dx * s, z: a.z + dz * s, dx, dz, at: gone + s });
    gone += len;
    carry = ((carry - len) % step + step) % step || step;
  }
  return out;
}

/**
 * Pavements, kerbs, middle dashes and zebras for the car roads of one tile. The asphalt itself is drawn by the caller
 * (a ribbon for every road); everything here sits on top of it.
 */
export function streetGeometry(roads: RoadTile[], colours: StreetColours, own: (x: number, z: number) => boolean = () => true): THREE.BufferGeometry | null {
  const cars = roads.filter(r => r.width >= CAR_ROAD_MIN_W && r.points.length >= 2);
  const m = new Mesh();
  const nearOther = (self: RoadTile, p: P, extra: number): boolean => {
    for (const o of cars) if (o !== self && distTo(p, o.points) < o.width / 2 + extra) return true;
    return false;
  };

  for (const r of cars) {
    const half = r.width / 2;
    // ---- pavements and kerbs, piece by piece; by a crossing a piece is cut finer, so the pavement runs up to the other road ----
    for (const s of walk(r.points, PIECE)) {
      if (!own(s.x, s.z)) continue;
      const px = -s.dz, pz = s.dx;
      const at = (l: number, o: number, y: number) => v(s.x + s.dx * l + px * o, y, s.z + s.dz * l + pz * o);
      for (const side of [1, -1]) {
        const e0 = side * half, e1 = side * (half + KERB_W), e2 = side * (half + KERB_W + PAVE_W), up = v(px * side, 0, pz * side);
        const blocked = (l0: number, l1: number) => [l0, (l0 + l1) / 2, l1].some((l) => [e0, (e0 + e2) / 2, e2].some((o) => { const p = at(l, o, 0); return nearOther(r, p, 0.1); }));
        const lay = (l0: number, l1: number) => {
          m.quad(at(l0, e0, PAVE_Y), at(l1, e0, PAVE_Y), at(l1, e1, PAVE_Y), at(l0, e1, PAVE_Y), colours.kerb, UP);
          m.quad(at(l0, e1, PAVE_Y), at(l1, e1, PAVE_Y), at(l1, e2, PAVE_Y), at(l0, e2, PAVE_Y), colours.pave, UP, [s.at + l0, s.at + l1, s.at + l1, s.at + l0]);
          m.quad(at(l0, e0, ROAD_Y), at(l1, e0, ROAD_Y), at(l1, e0, PAVE_Y), at(l0, e0, PAVE_Y), colours.kerb, up.clone().negate());
        };
        const h = PIECE / 2;
        if (!blocked(-h, h)) lay(-h, h);
        else for (let l = -h; l < h; l += 1) if (!blocked(l, l + 1)) lay(l, l + 1);
      }
    }
    // ---- dashes down the middle of a road with two ways ----
    if (r.width >= 6) {
      for (const s of walk(r.points, DASH_LEN + DASH_GAP)) {
        if (!own(s.x, s.z) || nearOther(r, s, 2.5)) continue;
        const px = -s.dz, pz = s.dx, hl = DASH_LEN / 2, hw = DASH_W / 2, y = ROAD_Y + 0.012;
        const c = (l: number, o: number) => v(s.x + s.dx * l + px * o, y, s.z + s.dz * l + pz * o);
        m.quad(c(-hl, -hw), c(hl, -hw), c(hl, hw), c(-hl, hw), colours.dash, UP);
      }
    }
    // ---- a zebra where this road ends against another one ----
    for (const end of [0, 1]) {
      const pts = end === 0 ? r.points : [...r.points].reverse();
      const a = pts[0], b = pts[1], len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1e-6 || !own(a.x, a.z)) continue;
      const hit = cars.find(o => o !== r && distTo(a, o.points) < o.width / 2 + 0.6);
      if (!hit) continue;
      const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, back = hit.width / 2 + 1 + ZEBRA_LEN / 2;
      if (len < back + ZEBRA_LEN / 2) continue;
      const cx = a.x + dx * back, cz = a.z + dz * back, px = -dz, pz = dx, y = ROAD_Y + 0.012;
      for (let o = -half + 0.5; o < half - 0.4; o += STRIPE_STEP) {
        const c = (l: number, q: number) => v(cx + dx * l + px * (o + q), y, cz + dz * l + pz * (o + q));
        m.quad(c(-ZEBRA_LEN / 2, -STRIPE_D / 2), c(ZEBRA_LEN / 2, -STRIPE_D / 2), c(ZEBRA_LEN / 2, STRIPE_D / 2), c(-ZEBRA_LEN / 2, STRIPE_D / 2), colours.zebra, UP);
      }
    }
  }
  return m.geometry();
}
