import * as THREE from 'three';
import { GLASS_SCALE, gripAt } from '../scene/glass';
import { CIG, SNOW } from '../scene/props';
import { HELD } from './gesture';

/**
 * Hands made in code. The rig has no finger bones, so a hand is a small mesh with its fingers already bent into a shape (relaxed, a fist,
 * round a glass...), skinned rigidly to the hand bone. Changing the shape rewrites the hand's corners in the person's own mesh: no extra draw call.
 *
 * Everything is built in the hand's own frame, written (a, b, c): `a` along the fingers, `b` out of the palm, `c` towards the thumb. That is
 * the hand bone's frame (fingers along -x on the right hand, +x on the left, palm towards -y, thumb towards +z) up to the sign of x, so the
 * right hand is the left one mirrored. Lengths are the pack's own (before the body is scaled to its height): metres divided by the body's fit.
 *
 * Good practice for a rig without finger bones, followed here:
 * - every digit is a chain of three joints that bend in one plane; the end joint (DIP) bends about two thirds of the middle one (PIP), as real fingers do;
 * - a ring sits on the bisector of every joint and is widened in the bend so a bent knuckle keeps its thickness instead of pinching;
 * - the fingers fall in a cascade, the little finger curling most, and the thumb opposes: it bends towards the palm and the little finger;
 * - the wrist ring is the pack's own, weighted half to the forearm as before, so the seam to the arm never moves or stretches;
 * - a grip round a held thing is solved, not tuned: every phalanx ends on the surface of the glass, so the fingers touch it on every body.
 */

export type HandShape = 'relaxed' | 'fist' | 'point' | 'open' | 'flat' | 'cup' | 'phone' | 'cig' | 'ball'
  // All vessel shapes fall through to the grip-wrap default case in spec().
  // Note: 'cup' vessel is mapped to 'cappuccino' by vesselShape() to avoid collision with the 'cup' hand pose.
  | 'rocks' | 'coupe' | 'highball' | 'copper' | 'demitasse' | 'cappuccino' | 'latte'
  | 'tea' | 'juice' | 'jar' | 'pint' | 'mug' | 'tulip' | 'redwine' | 'whitewine'
  | 'flute' | 'shot' | 'tumbler' | 'balloon' | 'copita' | 'caballito' | 'snifter';
export const HAND_SHAPES: readonly HandShape[] = [
  'relaxed', 'fist', 'point', 'open', 'flat', 'cup', 'phone', 'cig', 'ball',
  'rocks', 'coupe', 'highball', 'copper', 'demitasse', 'cappuccino', 'latte',
  'tea', 'juice', 'jar', 'pint', 'mug', 'tulip', 'redwine', 'whitewine',
  'flute', 'shot', 'tumbler', 'balloon', 'copita', 'caballito', 'snifter',
];

/** Corners around the palm and around a digit. */
const PALM_SIDES = 8, DIGIT_SIDES = 6, PALM_RINGS = 4, DIGIT_RINGS = 4;
/** A digit is closed at both ends: its tip, and a point buried in the palm behind its root, so no open end ever shows. */
const PALM_VERTS = PALM_SIDES * PALM_RINGS + 1, DIGIT_VERTS = DIGIT_SIDES * DIGIT_RINGS + 2;
/** Corners and index entries of one hand: the same for every shape, so a shape is only new positions. */
export const HAND = {
  verts: PALM_VERTS + 5 * DIGIT_VERTS,
  index: 3 * (PALM_SIDES * 2 * (PALM_RINGS - 1) + PALM_SIDES + 5 * (DIGIT_SIDES * 2 * (DIGIT_RINGS - 1) + DIGIT_SIDES * 2)),
};

/** A body's hand: its length, the wrist ring it grows from and the body's scale (to turn the held things' metres into the pack's units). */
export interface HandBody { len: number; wrist: THREE.Vector3[]; fit: number }

const A = new THREE.Vector3(1, 0, 0), B = new THREE.Vector3(0, 1, 0), C = new THREE.Vector3(0, 0, 1);
const deg = Math.PI / 180;

/**
 * The wrist ring of one hand of the pack's body, in the hand's own frame (a, b, c), from the corners that the pack weights between hand
 * and forearm at the wrist. Ordered round the arm. Null when the body has no clean ring there.
 */
export function wristRing(pos: Float32Array, ji: Uint8Array, wi: Uint8Array, count: number, hand: number, fore: number, at: THREE.Vector3, mirror: number): THREE.Vector3[] | null {
  const seen = new Map<string, THREE.Vector3>();
  for (let i = 0; i < count; i++) {
    const j0 = ji[i * 4], j1 = ji[i * 4 + 1], w = wi[i * 4];
    if (!((j0 === hand && j1 === fore) || (j0 === fore && j1 === hand)) || w < 100 || w > 156) continue;
    const x = pos[i * 3] - at.x, y = pos[i * 3 + 1] - at.y, z = pos[i * 3 + 2] - at.z;
    if (Math.abs(x) > 0.006) continue;
    const key = `${y.toFixed(4)}|${z.toFixed(4)}`;
    if (!seen.has(key)) seen.set(key, new THREE.Vector3(x * mirror, -y, z));
  }
  if (seen.size !== PALM_SIDES) return null;
  return order([...seen.values()]);
}
/** A plain wrist ring for a body without one: an octagon of the given width and depth. */
export function plainWrist(width: number, depth: number): THREE.Vector3[] {
  return order(Array.from({ length: PALM_SIDES }, (_, k) => { const t = ((k + 0.5) / PALM_SIDES) * Math.PI * 2; return new THREE.Vector3(0, -Math.sin(t) * depth / 2, Math.cos(t) * width / 2); }));
}
/** Sorted round the a axis, turning from +c towards -b (so every ring of the palm runs the same way as the digits' rings). */
function order(ps: THREE.Vector3[]): THREE.Vector3[] {
  const cb = ps.reduce((s, p) => s + p.y, 0) / ps.length, cc = ps.reduce((s, p) => s + p.z, 0) / ps.length;
  return ps.sort((p, q) => Math.atan2(-(p.y - cb), p.z - cc) - Math.atan2(-(q.y - cb), q.z - cc));
}

/** Measures of one hand, all from the forearm's length and the wrist ring. */
function measure(h: HandBody) {
  const L = h.len, wb = h.wrist.map((p) => p.y), wc = h.wrist.map((p) => p.z);
  const wristW = Math.max(...wc) - Math.min(...wc), wristT = Math.max(...wb) - Math.min(...wb);
  const W = Math.max(0.5 * L, wristW * 1.1);
  return {
    L, W, wristW, wristT, wb: (Math.max(...wb) + Math.min(...wb)) / 2, wc: (Math.max(...wc) + Math.min(...wc)) / 2,
    /** Wrist to the middle knuckle. */
    palm: 0.45 * L,
    /** Index to little finger: where across the palm, how long, how thick. */
    across: [0.3525, 0.1175, -0.1175, -0.3525].map((k) => k * W),
    long: [0.93, 1, 0.95, 0.77].map((k) => k * 0.5 * L),
    thick: [0.061, 0.063, 0.059, 0.052].map((k) => k * L),
    thumb: { long: [0.25, 0.165, 0.14].map((k) => k * L), thick: [0.078, 0.064, 0.06, 0.052].map((k) => k * L) },
  };
}
type Measure = ReturnType<typeof measure>;
/** How far along the fingers the knuckle line is at a point across the palm: the index knuckle stands furthest out, the little one furthest back. */
const knuckle = (m: Measure, c: number) => m.palm + 0.12 * c - (c < -0.25 * m.W ? 0.05 * m.L * (-c / m.W - 0.25) : 0);

/** Phalanx lengths of a finger: proximal, middle, distal (the distal one to the fingertip). */
const PHALANX = [0.47, 0.29, 0.24];

interface Digit { base: THREE.Vector3; dir: THREE.Vector3; axis: THREE.Vector3; lens: number[]; bend: number[]; radii: number[] }
/** One finger's pose: bends of MCP, PIP and DIP and its spread towards the thumb, in degrees. The DIP follows the PIP when left out. */
type Finger = [mcp: number, pip: number, dip?: number, splay?: number];
/** The thumb: turned out from the palm's edge (spread) and up off the palm (lift), then the bends of its MCP and IP. */
type Thumb = [spread: number, lift: number, mcp: number, ip: number];
interface Wrap { a: number; b: number; r: number }
interface Spec { fingers: Finger[]; thumb: Thumb; wrap?: Wrap; thumbWrap?: boolean }

/** Natural cascade: the further from the thumb, the more a finger curls. */
const cascade = (mcp: number, pip: number, step: number, splay = [6, 2, -3, -9]): Finger[] => [0, 1, 2, 3].map((i) => [mcp + step * i, pip + step * 1.4 * i, undefined, splay[i]]);
const FIST: Finger[] = [[82, 100, 62, 0], [86, 102, 64, 0], [88, 102, 64, -2], [90, 100, 62, -4]];

function spec(shape: HandShape, h: HandBody, m: Measure): Spec {
  const f = 1 / h.fit;
  switch (shape) {
    case 'relaxed': return { fingers: cascade(14, 24, 5), thumb: [34, 24, 12, 16] };
    case 'fist': return { fingers: FIST, thumb: [4, 24, 58, 40] };
    case 'point': return { fingers: [[2, 4, 2, 2], ...FIST.slice(1)], thumb: [4, 24, 58, 40] };
    case 'open': return { fingers: [[0, 2, 1, 14], [0, 2, 1, 4], [0, 3, 2, -8], [2, 4, 2, -20]], thumb: [55, 12, 0, -6] };
    case 'flat': return { fingers: [[0, 2, 1, 1], [0, 2, 1, 0], [0, 2, 1, -1], [1, 3, 2, -3]], thumb: [20, 8, 4, 4] };
    case 'cup': return { fingers: cascade(10, 14, 3, [3, 1, -2, -5]), thumb: [44, 14, 8, 10] };
    case 'phone': return { fingers: [[22, 80, 46, 2], [20, 84, 48, 0], [22, 84, 48, -2], [26, 82, 46, -4]], thumb: [26, 54, 22, 14] };
    case 'cig': {
      // Index and middle finger in a loose V, the cigarette held in the web between them; the other two curl away.
      const at = HELD.cig.along * f, mid = HELD.cig.across * f, s = (i: number, side: number) => {
        const k = knuckle(m, m.across[i]), reachTo = Math.max(at - k, m.L * 0.08), want = mid + side * (CIG.r + m.thick[i]) - m.across[i];
        return Math.atan2(want, reachTo) / deg;
      };
      return { fingers: [[10, 14, 8, s(0, 1)], [12, 16, 10, s(1, -1)], [62, 90, 54, -4], [70, 94, 56, -8]], thumb: [30, 26, 16, 18] };
    }
    case 'ball': return { fingers: cascade(0, 0, 0, [4, 1, -2, -5]), thumb: [40, 34, 0, 0], wrap: { a: HELD.snow.along * f, b: HELD.snow.palm * f + SNOW.r, r: SNOW.r }, thumbWrap: true };
    default: {
      // A glass: the fingers round its far side, the thumb round its near side, every phalanx ending on the glass.
      const { wall } = gripAt({ glass: shape }), r = wall * GLASS_SCALE * f;
      return { fingers: cascade(0, 0, 0, [2, 0, -2, -4]), thumb: [28, 62, 0, 0], wrap: { a: HELD.glass.along * f, b: HELD.glass.palm * f + r, r }, thumbWrap: true };
    }
  }
}

const v = () => new THREE.Vector3();
const t1 = v(), t2 = v(), t3 = v();
/** Distance from a point to the axis (along c) of a held thing. */
const offAxis = (p: THREE.Vector3, w: Wrap) => Math.hypot(p.x - w.a, p.y - w.b);
/** The smallest bend (radians, up to `max`) that brings the end of a phalanx onto the held thing's surface (`rho` from its axis). */
function wrapBend(from: THREE.Vector3, dir: THREE.Vector3, axis: THREE.Vector3, len: number, w: Wrap, rho: number, max: number): number {
  for (let a = 0; a <= max; a += 0.03) if (offAxis(t1.copy(dir).applyAxisAngle(axis, a).multiplyScalar(len).add(from), w) <= rho) return a;
  return max;
}

/** The five digits of a shape: index to little finger, then the thumb. */
function digits(m: Measure, s: Spec): Digit[] {
  const out: Digit[] = [];
  for (let i = 0; i < 4; i++) {
    const [mcp, pip, dip = pip * 0.66, splay = 0] = s.fingers[i], r = m.thick[i], c = m.across[i];
    const base = new THREE.Vector3(knuckle(m, c) - 0.45 * r, -0.002 * m.L / 0.16, c);
    const dir = A.clone().applyAxisAngle(B, -splay * deg), axis = v().crossVectors(dir, B).normalize();
    const lens = PHALANX.map((k) => k * m.long[i]), radii = [r * 0.98, r * 1.03, r * 0.94, r * 0.86];
    let bend = [mcp * deg, pip * deg, dip * deg];
    if (s.wrap) bend = wrapChain(base, dir, axis, lens, s.wrap, s.wrap.r + r * 0.95, [95, 108, 75]);
    out.push({ base, dir, axis, lens, bend, radii });
  }
  const [spread, lift, mcp, ip] = s.thumb, tr = m.thumb.thick;
  const base = new THREE.Vector3(0.24 * m.palm, m.wb * 0.3 + 0.06 * m.wristT, m.wc + 0.17 * m.W);
  const dir = v().set(Math.cos(spread * deg) * Math.cos(lift * deg), Math.sin(lift * deg), Math.sin(spread * deg) * Math.cos(lift * deg));
  // The thumb bends towards the palm and across it, towards the little finger.
  const toward = v().copy(C).multiplyScalar(-1).addScaledVector(B, 0.35);
  toward.addScaledVector(dir, -toward.dot(dir)).normalize();
  let axis = v().crossVectors(dir, toward).normalize(), bend = [0, mcp * deg, ip * deg];
  if (s.wrap && s.thumbWrap) {
    // Round the near side of the held thing, the other way from the fingers.
    axis = C.clone().negate();
    bend = wrapChain(base, dir, axis, m.thumb.long, s.wrap, s.wrap.r + tr[2] * 0.95, [0, 70, 80]);
  }
  out.push({ base, dir, axis, lens: m.thumb.long, bend, radii: tr });
  return out;
}
/** Bends of a whole chain wrapped round a held thing, joint by joint, each within its own limit in degrees. */
function wrapChain(base: THREE.Vector3, dir: THREE.Vector3, axis: THREE.Vector3, lens: number[], w: Wrap, rho: number, max: number[]): number[] {
  const p = base.clone(), d = dir.clone(), out: number[] = [];
  for (let j = 0; j < 3; j++) {
    const a = max[j] ? wrapBend(p, d, axis, lens[j], w, rho, max[j] * deg) : 0;
    d.applyAxisAngle(axis, a); p.addScaledVector(d, lens[j]); out.push(a);
  }
  return out;
}

/** Index entries of one hand (right hand's winding; the left hand flips each triangle). Shared by every shape. */
let INDEX: Uint16Array | null = null;
export function handIndex(): Uint16Array {
  if (INDEX) return INDEX;
  const ix: number[] = [];
  const tube = (start: number, sides: number, rings: number, back = false) => {
    for (let r = 0; r < rings - 1; r++) for (let k = 0; k < sides; k++) {
      const a = start + r * sides + k, b = start + r * sides + ((k + 1) % sides), c = a + sides, d = b + sides;
      ix.push(a, b, c, b, d, c);
    }
    const tip = start + sides * rings, last = start + sides * (rings - 1);
    for (let k = 0; k < sides; k++) ix.push(last + k, last + ((k + 1) % sides), tip);
    if (back) for (let k = 0; k < sides; k++) ix.push(start + ((k + 1) % sides), start + k, tip + 1);
  };
  tube(0, PALM_SIDES, PALM_RINGS);
  for (let i = 0; i < 5; i++) tube(PALM_VERTS + i * DIGIT_VERTS, DIGIT_SIDES, DIGIT_RINGS, true);
  return (INDEX = new Uint16Array(ix));
}

/**
 * Corners and normals of one hand in a shape, in the hand's own frame (a, b, c): `HAND.verts` positions, then as many normals.
 * The first ring of the palm is the wrist ring itself.
 */
export function buildHand(h: HandBody, shape: HandShape): Float32Array {
  const m = measure(h), s = spec(shape, h, m), out = new Float32Array(HAND.verts * 6);
  let n = 0;
  const put = (p: THREE.Vector3) => { p.toArray(out, n * 3); n++; };
  // The palm: the wrist ring, then rings that widen and flatten to the knuckles, closed by a low dome between the fingers' roots.
  const angles = h.wrist.map((p) => Math.atan2(-(p.y - m.wb) / m.wristT, (p.z - m.wc) / m.wristW));
  for (const p of h.wrist) put(p);
  const box = (x: number, e: number) => Math.sign(x) * Math.pow(Math.abs(x), e);
  const rings: [along: number, width: number, depth: number, lift: number, square: number][] = [
    [0.3 * m.palm, m.wristW * 0.6 + m.W * 0.4, m.wristT * 0.84, 0.002, 0.85],
    [0.68 * m.palm, m.W, Math.min(m.wristT * 0.72, 0.44 * m.W), 0.003, 0.6],
    [0, m.W * 0.98, Math.min(m.wristT * 0.64, 0.4 * m.W), -0.002, 0.5],
  ];
  for (const [along, width, depth, lift, sq] of rings) for (const t of angles) {
    const c = m.wc + box(Math.cos(t), sq) * width / 2, b = m.wb * 0.3 + lift * m.L / 0.16 - box(Math.sin(t), sq) * depth / 2;
    put(t2.set(along || knuckle(m, c) + 0.004 * m.L / 0.16, b, c));
  }
  put(t2.set(m.palm + 0.03 * m.L, -0.002 * m.L / 0.16, m.wc + 0.04 * m.W));
  // The digits: a ring on every joint's bisector, widened in the bend, then a ring short of the tip and the tip itself.
  for (const d of digits(m, s)) {
    const pts = [d.base.clone()], dirs: THREE.Vector3[] = [];
    const dir = d.dir.clone();
    for (let j = 0; j < 3; j++) { dir.applyAxisAngle(d.axis, d.bend[j]); dirs.push(dir.clone()); pts.push(pts[j].clone().addScaledVector(dir, d.lens[j])); }
    const ring = (centre: THREE.Vector3, normal: THREE.Vector3, r: number, bend: number) => {
      const nn = t3.copy(normal).normalize(), side = v().copy(d.axis).addScaledVector(nn, -d.axis.dot(nn)).normalize(), up = v().crossVectors(nn, side);
      const widen = Math.min(1.4, 1 / Math.cos(Math.min(bend, 1.6) / 2));
      for (let k = 0; k < DIGIT_SIDES; k++) {
        const t = (k / DIGIT_SIDES) * Math.PI * 2;
        put(t2.copy(centre).addScaledVector(side, Math.cos(t) * r).addScaledVector(up, Math.sin(t) * r * 0.9 * widen));
      }
    };
    // The root ring is a joint too (the knuckle): on the bisector of the palm's direction and the first phalanx, so a fist keeps round knuckles.
    ring(pts[0], v().addVectors(d.dir, dirs[0]), d.radii[0], d.bend[0]);
    ring(pts[1], v().addVectors(dirs[0], dirs[1]), d.radii[1], d.bend[1]);
    ring(pts[2], v().addVectors(dirs[1], dirs[2]), d.radii[2], d.bend[2]);
    ring(v().copy(pts[3]).addScaledVector(dirs[2], -0.6 * d.radii[3]), dirs[2], d.radii[3], 0);
    put(pts[3]);
    put(t2.copy(pts[0]).addScaledVector(d.dir, -1.3 * d.radii[0]));
  }
  // Smooth normals: each corner's faces, weighted by their area.
  const ix = handIndex(), N = out.subarray(HAND.verts * 3);
  for (let i = 0; i < ix.length; i += 3) {
    const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]];
    t1.fromArray(out, b * 3).sub(t3.fromArray(out, a * 3)); t2.fromArray(out, c * 3).sub(t3); t1.cross(t2);
    for (const k of [a, b, c]) { N[k * 3] += t1.x; N[k * 3 + 1] += t1.y; N[k * 3 + 2] += t1.z; }
  }
  for (let k = 0; k < HAND.verts; k++) { t1.fromArray(N, k * 3); if (t1.lengthSq() > 0) t1.normalize(); else t1.set(0, 0, 1); t1.toArray(N, k * 3); }
  return out;
}

/** Floats per nail in `handDetail`: its centre, the finger's direction, the back of the finger, its half width and its length. */
export const NAIL = 11;
/**
 * What tells a palm from the back of a hand, for a hand seen close up (the player's own, in first person), in the hand's own frame:
 * a nail on the back of every fingertip, and how much each corner faces the palm side (0 the back, 1 the palm), to shade the palm lighter.
 */
export function handDetail(h: HandBody, shape: HandShape): { nails: Float32Array; tone: Float32Array } {
  const m = measure(h), s = spec(shape, h, m), built = buildHand(h, shape), N = built.subarray(HAND.verts * 3);
  const nails = new Float32Array(5 * NAIL), tone = new Float32Array(HAND.verts), n = v(), back = v();
  // The palm faces +b.
  for (let i = 0; i < PALM_VERTS; i++) tone[i] = Math.min(1, Math.max(0, N[i * 3 + 1] * 1.4 + 0.3));
  digits(m, s).forEach((d, i) => {
    const dirs: THREE.Vector3[] = [], dir = d.dir.clone(), pts = [d.base.clone()];
    for (let j = 0; j < 3; j++) { dir.applyAxisAngle(d.axis, d.bend[j]); dirs.push(dir.clone()); pts.push(pts[j].clone().addScaledVector(dir, d.lens[j])); }
    const start = PALM_VERTS + i * DIGIT_VERTS;
    // A digit curls towards its palm side, so its back is the direction × the bending axis.
    for (let r = 0; r < DIGIT_RINGS; r++) {
      back.crossVectors(dirs[Math.min(r, 2)], d.axis).normalize();
      for (let k = 0; k < DIGIT_SIDES; k++) { const at = start + r * DIGIT_SIDES + k; n.fromArray(N, at * 3); tone[at] = Math.min(1, Math.max(0, -n.dot(back) * 1.3 + 0.35)); }
    }
    tone[start + DIGIT_SIDES * DIGIT_RINGS] = tone[start + DIGIT_SIDES * DIGIT_RINGS + 1] = 0.5;
    back.crossVectors(dirs[2], d.axis).normalize();
    const r = d.radii[3], len = Math.min(d.lens[2] * 0.62, r * 2.4);
    const c = pts[3].clone().addScaledVector(dirs[2], -0.5 * len - 0.25 * r).addScaledVector(back, r * 0.78);
    c.toArray(nails, i * NAIL); dirs[2].toArray(nails, i * NAIL + 3); back.toArray(nails, i * NAIL + 6); nails[i * NAIL + 9] = r * 0.72; nails[i * NAIL + 10] = len;
  });
  return { nails, tone };
}

/** Shapes are built once per body and shape, and shared by everyone with that body. */
const made = new Map<string, Float32Array>();
function shaped(key: string, h: HandBody, shape: HandShape): Float32Array {
  const k = `${key}|${shape}`;
  let s = made.get(k);
  if (!s) made.set(k, (s = buildHand(h, shape)));
  return s;
}

/** Seconds a hand takes to change its shape. */
const BLEND = 0.14;
type Side = 'Right' | 'Left';
interface State { shape: HandShape; from: Float32Array; k: number; at: number; root: THREE.Vector3; mirror: number; body: HandBody }

/** The two hands inside a person's mesh: their corners start at `at`, and a shape change blends there for a moment. */
export class HandRig {
  private side: Record<Side, State>;
  constructor(private geo: THREE.BufferGeometry, private key: string, hands: Record<Side, { at: number; root: THREE.Vector3; body: HandBody }>) {
    const st = (s: Side): State => ({ shape: 'relaxed', from: new Float32Array(HAND.verts * 6), k: 1, at: hands[s].at, root: hands[s].root, mirror: s === 'Right' ? -1 : 1, body: hands[s].body });
    this.side = { Right: st('Right'), Left: st('Left') };
    for (const s of ['Right', 'Left'] as const) this.write(this.side[s], shaped(this.keyOf(s), this.side[s].body, 'relaxed'), null, 1);
  }
  private keyOf(s: Side) { return `${this.key}|${s}`; }
  /** The shape each hand has now, or is blending to. */
  shape(s: Side): HandShape { return this.side[s].shape; }
  /** Starts a hand towards a shape; `now` skips the blend. */
  set(s: Side, shape: HandShape, now = false): void {
    const h = this.side[s];
    if (h.shape === shape && !now) return;
    // Blend from wherever the hand is, even half way through another change.
    const pos = this.geo.getAttribute('position').array as Float32Array, nor = this.geo.getAttribute('normal').array as Float32Array;
    this.read(h, pos, nor);
    h.shape = shape; h.k = now ? 1 : 0;
    if (now) this.write(h, shaped(this.keyOf(s), h.body, shape), null, 1);
  }
  /** Moves blends on; returns whether anything changed. */
  update(dt: number): boolean {
    let any = false;
    for (const s of ['Right', 'Left'] as const) {
      const h = this.side[s];
      if (h.k >= 1) continue;
      h.k = Math.min(1, h.k + dt / BLEND);
      const e = h.k * h.k * (3 - 2 * h.k);
      this.write(h, shaped(this.keyOf(s), h.body, h.shape), h.from, e);
      any = true;
    }
    return any;
  }
  /** Copies a hand's corners back out of the mesh into its own frame, as the start of a blend. */
  private read(h: State, pos: Float32Array, nor: Float32Array): void {
    for (let i = 0; i < HAND.verts; i++) {
      const o = (h.at + i) * 3, q = i * 3, r = HAND.verts * 3 + q;
      h.from[q] = (pos[o] - h.root.x) * h.mirror; h.from[q + 1] = -(pos[o + 1] - h.root.y); h.from[q + 2] = pos[o + 2] - h.root.z;
      h.from[r] = nor[o] * h.mirror; h.from[r + 1] = -nor[o + 1]; h.from[r + 2] = nor[o + 2];
    }
  }
  /** Writes a shape (or `k` of the way from `from` to it) into the mesh. */
  private write(h: State, to: Float32Array, from: Float32Array | null, k: number): void {
    const P = this.geo.getAttribute('position') as THREE.BufferAttribute, Nn = this.geo.getAttribute('normal') as THREE.BufferAttribute;
    const pos = P.array as Float32Array, nor = Nn.array as Float32Array, V = HAND.verts * 3;
    const f = from ?? to, mix = (j: number) => f[j] + (to[j] - f[j]) * k;
    for (let i = 0; i < HAND.verts; i++) {
      const o = (h.at + i) * 3, q = i * 3;
      pos[o] = h.root.x + mix(q) * h.mirror; pos[o + 1] = h.root.y - mix(q + 1); pos[o + 2] = h.root.z + mix(q + 2);
      t1.set(mix(V + q) * h.mirror, -mix(V + q + 1), mix(V + q + 2)).normalize();
      nor[o] = t1.x; nor[o + 1] = t1.y; nor[o + 2] = t1.z;
    }
    P.addUpdateRange(h.at * 3, V); Nn.addUpdateRange(h.at * 3, V);
    P.needsUpdate = true; Nn.needsUpdate = true;
  }
}
