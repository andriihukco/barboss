import * as THREE from 'three';
import type { Appearance } from './look';
import { motifCode, type Motif } from './patterns';
import { wrapBody, type Part } from './wrap';

/**
 * Outerwear and scarves are drawn by the game, not taken from the model pack: tubes round the torso, the arms and the neck. Each ring
 * is measured on the body it is made for, so the cloth stands just outside the outfit under it whatever its shape (broad shoulders,
 * lapels, a long skirt), and every point takes the bones and weights of the nearest body vertex of its own part, so it bends, sits and
 * breathes with the body.
 */
export interface OuterMesh { pos: Float32Array; nor: Float32Array; col: Float32Array; ji: Uint8Array; wi: Uint8Array; idx: Uint16Array; uv: Float32Array; motif: Float32Array; /** Body vertices under a closed garment: the outfit there is not drawn. */ hidden?: Uint8Array }
/** The outfit a garment is fitted to, in its rest pose: vertex positions, two bones and the first one's weight per vertex, and the world position of a bone. */
export interface BodyShape { pos: Float32Array; ji: Uint8Array; wi: Uint8Array; count: number; /** Its triangles, to measure between the vertices too. */ idx?: Uint16Array; /** 1 for the vertices of the shirt or jacket. */ upper?: Uint8Array; /** Lowest point of the outfit's upper garments (shirt, jacket), so a short garment can reach over it. */ top?: number; /** The same object for the same outfit: what it measures and what is made for it is kept. */ key?: object; at: (bone: string) => THREE.Vector3 }

/** 0 the main colour, 1 the trim (fur, rib, belt), 2 the accent (a stripe of the second colour). */
type Kind = 0 | 1 | 2;
/** Torso ring: height, half-width, half-depth (the least the ring may be), kind, and how far its middle moves back (a hood lying on the back). */
type Ring = [y: number, rx: number, rz: number, kind?: Kind, back?: number];
/** Arm ring: distance along the arm, least radius, kind. */
type ArmRing = [x: number, r: number, kind?: Kind];
/** A design on the main cloth: which, how many times round the body, and the height it spans (once for a band, one repeat otherwise). */
interface Design { motif: Motif; around: number; from: number; to: number; band?: boolean; sleeves?: boolean }
interface Style { main: string; trim: string; accent?: string; torso: Ring[]; arm: ArmRing[]; design?: Design; /** Main colour stays when the player recolours: only for the event coat. */ fixedTrim?: boolean; /** Extra room for a thick garment, in metres. */ loft?: number; /** Puffer quilting: every other ring stands out this much. */ puff?: number; /** A knitted scarf shows its rib. */ knit?: boolean }

/**
 * Measurements are written for the reference body (a woman in a T-shirt): hips at 0.878, neck at 1.241, the shoulder joint at
 * x 0.159, y 1.223 and the wrist at x 0.579. Every body maps them onto its own joints.
 */
const REF = { hip: 0.878, neck: 1.241, arm: 0.159, hand: 0.579, armY: 1.223 };
const band = <T,>(n: number, y0: number, y1: number, r: (y: number, odd: boolean) => T): T[] => Array.from({ length: n }, (_, i) => r(y0 + ((y1 - y0) * i) / (n - 1), i % 2 === 1));

/** The shapes everyone shares: a hem, the body, the shoulders closing in, a collar. */
const HEM = (y: number, kind: Kind = 1): Ring[] => [[y, 0.2, 0.15, kind], [y + 0.04, 0.2, 0.15, kind]];
const BODY: Ring[] = [[0.92, 0.19, 0.14], [1.02, 0.19, 0.14], [1.12, 0.21, 0.14], [1.19, 0.21, 0.14], [1.25, 0.14, 0.1], [1.29, 0.08, 0.08]];
const CREW: Ring[] = [[1.31, 0.075, 0.075, 1], [1.34, 0.075, 0.075, 1]];
const SLEEVE: ArmRing[] = [[0.08, 0.075], [0.16, 0.072], [0.3, 0.062], [0.46, 0.056]];
const CUFF: ArmRing[] = [[0.52, 0.056, 1], [0.58, 0.056, 1]];
/** A knitted jumper: rib at the hem, the cuffs and the neck; `design` goes on the chest. */
const jumper = (main: string, trim: string, design?: Design, accent?: string): Style => ({ main, trim, accent, torso: [...HEM(0.82), ...BODY, ...CREW], arm: [...SLEEVE, ...CUFF], design });

const STYLES: Record<string, Style> = {
  jacket: {
    main: '#3f5f8f', trim: '#2c3f60',
    torso: [[0.8, 0.2, 0.15, 1], [0.85, 0.2, 0.15, 1], [0.92, 0.19, 0.14], [1.02, 0.19, 0.14], [1.12, 0.21, 0.14], [1.21, 0.21, 0.14], [1.27, 0.14, 0.1], [1.31, 0.08, 0.08], [1.35, 0.09, 0.09, 1], [1.37, 0.09, 0.09, 1]],
    arm: [[0.08, 0.075], [0.16, 0.072], [0.3, 0.062], [0.46, 0.058], [0.52, 0.058, 1], [0.58, 0.058, 1]],
  },
  coat: {
    main: '#a58a62', trim: '#5b4630',
    torso: [[0.68, 0.25, 0.19], [0.74, 0.235, 0.18], [0.8, 0.22, 0.165], [0.92, 0.19, 0.145], [0.95, 0.19, 0.145, 1], [0.99, 0.19, 0.145, 1], [1.04, 0.19, 0.14], [1.12, 0.21, 0.14], [1.21, 0.21, 0.14], [1.27, 0.15, 0.105], [1.3, 0.1, 0.095, 1], [1.36, 0.12, 0.11, 1], [1.38, 0.115, 0.108, 1]],
    arm: [[0.08, 0.076], [0.16, 0.074], [0.3, 0.065], [0.46, 0.06], [0.52, 0.062, 1], [0.58, 0.062, 1]],
  },
  santa: {
    main: '#c8102e', trim: '#f6f3ea', fixedTrim: true, loft: 0.006,
    torso: [[0.7, 0.25, 0.195, 1], [0.75, 0.24, 0.185, 1], [0.8, 0.225, 0.17], [0.86, 0.21, 0.16], [0.94, 0.195, 0.145], [0.97, 0.195, 0.145, 2], [1.01, 0.195, 0.145, 2], [1.06, 0.19, 0.14], [1.13, 0.21, 0.14], [1.21, 0.21, 0.14], [1.27, 0.15, 0.105], [1.31, 0.095, 0.095, 1], [1.36, 0.11, 0.105, 1], [1.38, 0.11, 0.105, 1]],
    arm: [[0.08, 0.076], [0.16, 0.074], [0.3, 0.066], [0.45, 0.062], [0.5, 0.066, 1], [0.58, 0.066, 1]],
    accent: '#1e1a18',
  },
  puffer: {
    main: '#d2452f', trim: '#7b261a', loft: 0.012, puff: 0.022,
    torso: [[0.78, 0.2, 0.15, 1], ...band(13, 0.8, 1.24, (y): Ring => [y, 0.2, 0.15]), [1.27, 0.14, 0.105], [1.3, 0.095, 0.095], [1.34, 0.1, 0.1, 1], [1.4, 0.1, 0.1, 1]],
    arm: [[0.08, 0.076], ...band(9, 0.16, 0.5, (x): ArmRing => [x, 0.06]), [0.54, 0.058, 1], [0.58, 0.058, 1]],
  },
  // Knitted jumpers worn over the outfit.
  knit: jumper('#2f5f86', '#24496a', { motif: 'rib', around: 10, from: 0.85, to: 1.15, sleeves: true }),
  'xmas-trees': jumper('#b3123d', '#f6f3ea', { motif: 'trees', around: 4, from: 0.95, to: 1.15, band: true, sleeves: false }),
  'xmas-snow': jumper('#1f4f8a', '#f6f3ea', { motif: 'snow', around: 5, from: 0.9, to: 1.08, sleeves: true }),
  'xmas-deer': jumper('#2f6a46', '#f6f3ea', { motif: 'deer', around: 4, from: 0.96, to: 1.16, band: true }),
  'xmas-candles': jumper('#7a1f2b', '#f4c63d', { motif: 'candles', around: 4, from: 0.95, to: 1.15, band: true }),
  'fair-isle': jumper('#e9e1cf', '#7a2a1e', { motif: 'zigzag', around: 6, from: 1.02, to: 1.17, band: true }),
  dots: jumper('#24262b', '#1a1b1f', { motif: 'dots', around: 8, from: 0.85, to: 0.98, sleeves: true }),
  hearts: jumper('#f2c2d4', '#d86b94', { motif: 'hearts', around: 6, from: 0.85, to: 1.0, sleeves: true }),
  stars: jumper('#1d2a4a', '#f4c63d', { motif: 'stars', around: 6, from: 0.85, to: 1.0, sleeves: true }),
  argyle: jumper('#6a4a8a', '#3d2a52', { motif: 'argyle', around: 5, from: 0.85, to: 1.05 }),
  breton: jumper('#2c3f78', '#f4f0e6', { motif: 'stripes', around: 1, from: 0.84, to: 0.94, sleeves: true }),
  hoodie: {
    main: '#7a8088', trim: '#5f656d',
    torso: [...HEM(0.8), ...BODY, [1.31, 0.09, 0.09], [1.33, 0.13, 0.13, 1, 0.04], [1.38, 0.13, 0.12, 1, 0.07], [1.41, 0.1, 0.08, 1, 0.08]],
    arm: [...SLEEVE, ...CUFF], design: { motif: 'rib', around: 12, from: 0.82, to: 0.86 },
  },
  cardigan: { main: '#b8a27a', trim: '#8a7650', torso: [...HEM(0.78), ...BODY, [1.31, 0.09, 0.09, 1], [1.33, 0.1, 0.1, 1]], arm: [...SLEEVE, ...CUFF], design: { motif: 'rib', around: 14, from: 0.8, to: 1.0, sleeves: true } },
  vest: { main: '#5a3a2a', trim: '#3f281c', loft: 0.004, torso: [...HEM(0.84), ...BODY.slice(0, 4), [1.25, 0.15, 0.105], [1.29, 0.1, 0.09, 1], [1.31, 0.1, 0.09, 1]], arm: [] },
  'puffer-vest': { main: '#2f6a46', trim: '#1f4a30', loft: 0.012, puff: 0.02, torso: [[0.8, 0.2, 0.15, 1], ...band(11, 0.82, 1.22, (y): Ring => [y, 0.2, 0.15]), [1.26, 0.15, 0.105], [1.3, 0.1, 0.095, 1], [1.35, 0.1, 0.095, 1]], arm: [] },
  bomber: { main: '#3f4a32', trim: '#c46a2a', loft: 0.006, torso: [[0.84, 0.2, 0.15, 1], [0.88, 0.2, 0.15, 1], ...BODY, [1.31, 0.09, 0.09, 1], [1.34, 0.09, 0.09, 1]], arm: [[0.08, 0.078], [0.16, 0.076], [0.3, 0.068], [0.46, 0.062], [0.52, 0.056, 1], [0.58, 0.056, 1]] },
  plaid: { main: '#b3123d', trim: '#24262b', torso: [...HEM(0.8, 0), ...BODY, [1.31, 0.09, 0.09, 1], [1.35, 0.1, 0.1, 1]], arm: [...SLEEVE, [0.52, 0.056], [0.58, 0.056, 1]], design: { motif: 'check', around: 6, from: 0.8, to: 0.92, sleeves: true } },
  raincoat: {
    main: '#f2c230', trim: '#d9a51a', loft: 0.004,
    torso: [[0.66, 0.255, 0.2, 1], [0.69, 0.25, 0.195], [0.8, 0.22, 0.165], [0.92, 0.19, 0.145], [1.04, 0.19, 0.14], [1.12, 0.21, 0.14], [1.21, 0.21, 0.14], [1.27, 0.15, 0.105], [1.31, 0.1, 0.095], [1.34, 0.13, 0.13, 1, 0.04], [1.39, 0.13, 0.12, 1, 0.07]],
    arm: [[0.08, 0.078], [0.16, 0.076], [0.3, 0.068], [0.46, 0.064], [0.52, 0.068, 1], [0.58, 0.068, 1]],
  },
  parka: {
    main: '#4a5a3a', trim: '#c9b48a', loft: 0.01,
    torso: [[0.7, 0.245, 0.19, 0], [0.74, 0.24, 0.185], [0.8, 0.22, 0.165], [0.92, 0.19, 0.145], [1.04, 0.19, 0.14], [1.12, 0.21, 0.14], [1.21, 0.21, 0.14], [1.27, 0.15, 0.105], [1.31, 0.1, 0.095], [1.33, 0.14, 0.14, 1, 0.03], [1.38, 0.15, 0.13, 1, 0.06], [1.42, 0.12, 0.1, 1, 0.07]],
    arm: [[0.08, 0.078], [0.16, 0.076], [0.3, 0.068], [0.46, 0.064], [0.52, 0.064, 0], [0.58, 0.064, 0]], design: { motif: 'quilt', around: 8, from: 0.8, to: 0.92 },
  },
  // Scarves: a thick wrap round the neck. The ends are added separately.
  'scarf-red': { main: '#c8102e', trim: '#9a0c23', torso: [], arm: [] },
  'scarf-stripe': { main: '#c8102e', trim: '#2f7a3f', accent: '#f6f3ea', torso: [], arm: [] },
  'scarf-knit': { main: '#e0a93b', trim: '#b07a2a', knit: true, torso: [], arm: [] },
  'scarf-blue': { main: '#2f5f86', trim: '#f6f3ea', torso: [], arm: [] },
};
/** Ids of every outer garment and every scarf the game can draw. */
export const OUTER_IDS = Object.keys(STYLES).filter((k) => !k.startsWith('scarf-'));
export const SCARF_IDS = Object.keys(STYLES).filter((k) => k.startsWith('scarf-')).map((k) => k.slice(6));

const darker = (hex: string, k: number) => new THREE.Color(hex).multiplyScalar(k);
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SEGS = 20;
/** Room between the cloth and the outfit: more in front and behind, where a seated or bending body pushes out. */
const PAD_SIDE = 0.016, PAD_FRONT = 0.024, PAD_ARM = 0.012;

interface Point { /** Exact skin (four bones and weights), when the point was cut from the body. */ skin?: [number[], number[]]; /** A hair's width from the point before it in the tube: it moves exactly as that one does. */ twin?: boolean; p: THREE.Vector3; c: THREE.Color; uv: [number, number]; motif: number; part: 'torso' | 'left' | 'right'; w: number; j: [number, number] }
interface Tube { v: Point[]; i: number[]; /** Normals, when they are known better than the faces can tell (a cut-out surface). */ n?: THREE.Vector3[] }

/** A tube through rings of SEGS + 1 points (the last repeats the first, so a design wraps without a seam); faces look outwards. */
function tube(rings: Point[][], centre: THREE.Vector3): Tube {
  const v: Point[] = rings.flat(), i: number[] = [], n = SEGS + 1;
  for (let r = 0; r + 1 < rings.length; r++) for (let a = 0; a < SEGS; a++) {
    const a0 = r * n + a, a1 = a0 + 1, b0 = a0 + n, b1 = b0 + 1;
    i.push(a0, a1, b1, a0, b1, b0);
  }
  // Which way does the first face look? Outwards means away from the middle of its ring.
  const [t0, t1, t2] = [v[i[0]].p, v[i[1]].p, v[i[2]].p], nn = new THREE.Vector3().subVectors(t1, t0).cross(new THREE.Vector3().subVectors(t2, t0));
  const mid = new THREE.Vector3().add(t0).add(t1).add(t2).divideScalar(3).sub(centre);
  if (nn.dot(mid) < 0) for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]];
  return { v, i };
}

/** Parts of the rig, by bone name. */
const TORSO = ['Hips', 'Spine', 'Spine1', 'Spine2', 'LeftShoulder', 'RightShoulder'], NECK = ['Neck'], LEGS = ['LeftUpLeg', 'RightUpLeg'];
const ARM = (s: 'Left' | 'Right') => [`${s}Arm`, `${s}ForeArm`];

/** Where the reference body's landmarks are on this body. Without a body (tests), the reference itself. */
function frame(body: BodyShape | undefined) {
  if (!body) return { hip: REF.hip, neck: REF.neck, arm: REF.arm, hand: REF.hand, armY: REF.armY, armZ: 0 };
  const h = body.at('Hips'), n = body.at('Neck'), a = body.at('LeftArm'), w = body.at('LeftHand');
  return { hip: h.y, neck: n.y, arm: a.x, hand: w.x, armY: a.y, armZ: a.z };
}

/** The outfit's surface as points: its vertices and a grid on every triangle, each with the main bone of its nearest corner. Made once per body. */
interface Cloud { pos: Float32Array; bone: Uint8Array; n: number }
const clouds = new WeakMap<object, Cloud>();
const dominant = (body: BodyShape, i: number) => (body.wi[i] >= 128 ? body.ji[i * 2] : body.ji[i * 2 + 1]);
function cloudOf(body: BodyShape): Cloud {
  let c = clouds.get(body.key ?? body);
  if (c) return c;
  const idx = body.idx, STEP = 4, per = ((STEP + 1) * (STEP + 2)) / 2, tris = idx ? idx.length / 3 : 0, n = body.count + tris * per;
  c = { pos: new Float32Array(n * 3), bone: new Uint8Array(n), n };
  c.pos.set(body.pos.subarray(0, body.count * 3));
  for (let i = 0; i < body.count; i++) c.bone[i] = dominant(body, i);
  let o = body.count;
  for (let t = 0; t < tris; t++) {
    const [a, b, d] = [idx![t * 3], idx![t * 3 + 1], idx![t * 3 + 2]];
    for (let u = 0; u <= STEP; u++) for (let v = 0; u + v <= STEP; v++) {
      const wa = u / STEP, wb = v / STEP, wd = 1 - wa - wb;
      for (let k = 0; k < 3; k++) c.pos[o * 3 + k] = body.pos[a * 3 + k] * wa + body.pos[b * 3 + k] * wb + body.pos[d * 3 + k] * wd;
      c.bone[o++] = dominant(body, wa >= wb && wa >= wd ? a : wb >= wd ? b : d);
    }
  }
  clouds.set(body.key ?? body, c);
  return c;
}

/** The points of `pick` inside the slab `lo..hi` along `axis` (and on the given side of the body), as a flat list of the two other coordinates round `c`. */
function slab(body: BodyShape, pick: Set<number>, axis: 0 | 1, lo: number, hi: number, c: [number, number], side: 1 | 0): number[] {
  const cl = cloudOf(body), out: number[] = [];
  for (let i = 0; i < cl.n; i++) {
    if (!pick.has(cl.bone[i])) continue;
    const x = cl.pos[i * 3], y = cl.pos[i * 3 + 1], z = cl.pos[i * 3 + 2], t = axis === 1 ? y : x;
    if (t < lo || t > hi || (side && x <= 0)) continue;
    // Torso rings lie in x-z round the body's middle line; arm rings in y-z round the arm.
    out.push(axis === 1 ? x : y - c[0], z - c[1]);
  }
  return out;
}
/** How far the points of a slab reach from its middle in direction `q`. */
function reach(pts: number[], q: number): number {
  const cos = Math.cos(q), sin = Math.sin(q);
  let best = -Infinity;
  for (let i = 0; i < pts.length; i += 2) { const d = pts[i] * cos + pts[i + 1] * sin; if (d > best) best = d; }
  return best;
}
const ellipse = (rx: number, rz: number, q: number) => (rx * rz) / Math.hypot(rz * Math.cos(q), rx * Math.sin(q));

/** One garment, measured on `body`: the cloth cut from the body's surface, rings for the trims (hem, cuffs, collar, belt) and the skirt of a long coat. Without a body (tests), all rings. */
function build(style: Style, look: Appearance, body: BodyShape | undefined, bone: (name: string) => number): Tube[] {
  const f = frame(body), recolour = look.outerColor && !style.fixedTrim;
  const colour = { 0: new THREE.Color(look.outerColor || style.main), 1: recolour ? darker(look.outerColor, 0.62) : new THREE.Color(style.trim), 2: new THREE.Color(style.accent ?? style.trim) };
  const ys = (y: number) => f.hip + ((y - REF.hip) * (f.neck - f.hip)) / (REF.neck - REF.hip), xs = (x: number) => f.arm + ((x - REF.arm) * (f.hand - f.arm)) / (REF.hand - REF.arm);
  const unY = (y: number) => REF.hip + ((y - f.hip) * (REF.neck - REF.hip)) / (f.neck - f.hip), unX = (x: number) => REF.arm + ((x - f.arm) * (REF.hand - REF.arm)) / (f.hand - f.arm);
  const ids = (names: string[]) => new Set(names.map(bone).filter((b) => b >= 0)), d = style.design, loft = style.loft ?? 0, out: Tube[] = [];
  const motif = (kind: Kind, onArm: boolean) => (kind === 0 && d && (!onArm || d.sleeves !== false) ? motifCode(d.motif, d.band && !onArm) : 0);
  /** Two rings where the colour changes, a hair's width apart, so the edge is crisp instead of a smear across the next band. */
  const twins = new Set<Ring | ArmRing>();
  let last: number[] = [];
  const crisp = <R extends Ring | ArmRing>(rings: R[], at: 0, kindAt: 3 | 2): R[] => rings.flatMap((r, k) => {
    const n = rings[k + 1];
    if (!n || (n[kindAt] ?? 0) === (r[kindAt] ?? 0)) return [r];
    const t = Object.assign([...r], { [at]: r[at] + (n[at] - r[at]) * 0.04, [kindAt]: n[kindAt] ?? 0 }) as R;
    twins.add(t); return [r, t];
  });
  /** A band of one ring is drawn as two, a little apart. */
  const thick = <R extends Ring | ArmRing>(rings: R[], dy: number): R[] => (rings.length > 1 ? rings : [Object.assign([...rings[0]], { 0: rings[0][0] - dy }) as R, Object.assign([...rings[0]], { 0: rings[0][0] + dy }) as R]);
  /** Runs of rings of the same colour that is not the main one: hems, cuffs, collars, belts. */
  const bands = <R extends Ring | ArmRing>(rings: R[], kindAt: 3 | 2): R[][] => rings.reduce<R[][]>((all, r, k) => { if ((r[kindAt] ?? 0) !== 0) { if (k && (rings[k - 1][kindAt] ?? 0) === (r[kindAt] ?? 0) && all.length) all[all.length - 1].push(r); else all.push([r]); } return all; }, []);

  const torsoTube = (list: Ring[]) => {
    const rings = crisp(list, 0, 3), y = rings.map(([r]) => ys(r)), pr: Point[][] = [];
    rings.forEach((ring, k) => {
      const [ry, rx, rz, kind = 0, back = 0] = ring, twin = twins.has(ring);
      // The slab reaches the rings on both sides, and at least 4 cm: a low-poly outfit has its edge loops far apart, and a thin slab between two loops would find nothing.
      const at = y[k], lo = Math.min(k ? y[k - 1] : at, at - 0.04), hi = Math.max(k + 1 < y.length ? y[k + 1] : at, at + 0.04);
      // The skirt of a long coat covers the thighs, the collar covers the neck.
      const pick = ids([...TORSO, ...(ry < 0.93 ? LEGS : []), ...(ry > 1.24 ? NECK : [])]), cz = 0.005 - back;
      const puff = style.puff && kind === 0 && k % 2 === 0 ? style.puff : 0;
      // A twin ring is measured as the ring it doubles, so the colour edge is a clean line, not a step.
      const pts = twin ? last : body ? slab(body, pick, 1, lo, hi, [0, cz], 0) : [];
      last = pts;
      pr.push(Array.from({ length: SEGS + 1 }, (_, a) => {
        const q = (a / SEGS) * Math.PI * 2, front = Math.abs(Math.sin(q));
        let r = ellipse(rx, rz, q);
        if (pts.length) { const m = reach(pts, q); if (Number.isFinite(m)) r = Math.max(r * 0.9, m + PAD_SIDE + (PAD_FRONT - PAD_SIDE) * front); }
        r += loft + puff + (kind === 1 ? 0.004 : kind === 2 ? 0.003 : 0);
        const v = d ? (ry - d.from) / (d.to - d.from) : 0;
        return { twin, p: new THREE.Vector3(Math.cos(q) * r, at, cz + Math.sin(q) * r), c: colour[kind], uv: [((SEGS - a) / SEGS) * (d?.around ?? 1), v], motif: motif(kind, false), part: 'torso', w: Math.round(255 * (1 - smooth(f.hip - 0.04, f.neck - 0.06, at))), j: [bone('Hips'), bone('Spine2')] };
      }));
    });
    out.push(tube(pr, new THREE.Vector3(0, y[0], 0.005)));
  };
  const armTubes = (list: ArmRing[]) => {
    for (const s of [1, -1] as const) {
      const side = s > 0 ? 'Left' : 'Right', rings = crisp(list, 0, 2), x = rings.map(([r]) => xs(r)), pr: Point[][] = [];
      rings.forEach((ring, k) => {
        const [rx, r0, kind = 0] = ring, twin = twins.has(ring);
        const at = x[k], lo = Math.min(k ? x[k - 1] : at, at - 0.04), hi = Math.max(k + 1 < x.length ? x[k + 1] : at, at + 0.04);
        // Measured on the left arm; the right one is its mirror image.
        const pick = ids([...ARM('Left'), ...(rx < 0.2 ? ['LeftShoulder'] : [])]), puff = style.puff && kind === 0 && k % 2 === 1 ? style.puff * 0.7 : 0;
        const pts = twin ? last : body ? slab(body, pick, 0, lo, hi, [f.armY, f.armZ], 1) : [];
        last = pts;
        pr.push(Array.from({ length: SEGS + 1 }, (_, a) => {
          const q = (a / SEGS) * Math.PI * 2;
          let r = r0;
          if (pts.length) { const m = reach(pts, q); if (Number.isFinite(m)) r = Math.max(r0 * 0.85, m + PAD_ARM + (rx < 0.2 ? 0.012 : 0)); }
          r += loft * 0.6 + puff + (kind === 1 ? 0.003 : 0);
          const v = d ? (rx - 0.12) / Math.max(0.05, (d.to - d.from) * 1.2) : 0;
          return { twin, p: new THREE.Vector3(s * at, f.armY + Math.cos(q) * r, f.armZ + Math.sin(q) * r), c: colour[kind], uv: [(a / SEGS) * Math.max(1, Math.round((d?.around ?? 2) / 3)), v], motif: motif(kind, true), part: s > 0 ? 'left' : 'right', w: Math.round(255 * (1 - smooth(f.arm + 0.17, f.arm + 0.29, at))), j: [bone(`${side}Arm`), bone(`${side}ForeArm`)] };
        }));
      });
      out.push(tube(pr, new THREE.Vector3(s * x[0], f.armY, f.armZ)));
    }
  };

  // A short garment over a longer jacket: its hem comes down to cover the jacket, but never much below the hips.
  let torso = style.torso;
  if (torso.length) {
    const hem = torso[0][0], waist = 0.92, want = body?.top === undefined ? hem : REF.hip + ((Math.max(body.top - 0.02, f.hip - 0.09) - f.hip) * (REF.neck - REF.hip)) / (f.neck - f.hip);
    if (want < hem && hem < waist) torso = torso.map((r): Ring => (r[0] < waist ? [waist - ((waist - r[0]) * (waist - want)) / (waist - hem), r[1], r[2], r[3], r[4]] : r));
  }
  if (!body?.idx) { if (torso.length) torsoTube(torso); if (style.arm.length) armTubes(style.arm); return out; }

  // Where the cut-out cloth starts and ends: above the hem band, below the collar band, short of the cuffs. Below the hips a long coat hangs free as a skirt of rings.
  let h = 0;
  while (h + 1 < torso.length && (torso[h][3] ?? 0) !== 0) h++;
  const hemTop = h ? torso[h - 1][0] : torso[0][0], cut = torso[0][0] < 0.75 ? Math.max(hemTop, 0.84) : hemTop, collar = torso.find((r) => r[0] > 1.2 && (r[3] ?? 0) !== 0)?.[0] ?? torso[torso.length - 1][0];
  const cuffs = style.arm.filter((r) => r[0] > 0.4 && (r[2] ?? 0) !== 0), cuff = style.arm.length ? (cuffs[0]?.[0] ?? style.arm[style.arm.length - 1][0]) : 0;
  // The skirt reaches 2 cm up under the cut cloth, so no gap opens between them.
  const above = torso.find((r) => r[0] > cut), skirt: Ring[] = [...torso.filter((r) => r[0] <= cut), ...(above ? [[cut + 0.02, above[1], above[2], 0, above[4]] as Ring] : [])];
  if (torso[0][0] < cut - 0.02 && skirt.length > 1) torsoTube(skirt);
  for (const b of bands(torso, 3)) if (b[0][0] >= cut - 0.001 || torso[0][0] >= cut - 0.02) torsoTube(thick(b, 0.012));
  for (const b of bands(style.arm, 2)) armTubes(thick(b, 0.012));

  const parts = { torso: ids([...TORSO, ...NECK, ...LEGS]), left: ids(ARM('Left')), right: ids(ARM('Right')) };
  const w = wrapBody(body as BodyShape & { idx: Uint16Array }, {
    part: (b) => (parts.torso.has(b) ? 'torso' : parts.left.has(b) ? 'left' : parts.right.has(b) ? 'right' : null),
    hem: ys(cut) - 0.006, collar: ys(collar) + 0.012, cuff: cuff ? xs(cuff) + 0.012 : 0, pad: 0.009 + loft, armPad: 0.008 + loft * 0.6, puff: style.puff,
  });
  // The design follows the body round (u) and up (v), as on the rings; a triangle across the back seam takes its u from one side.
  const v: Point[] = [], n: THREE.Vector3[] = [];
  const uvOf = (p: THREE.Vector3, part: Part): [number, number] => {
    if (part === 'torso') { const q = (Math.atan2(p.z - 0.005, p.x) + Math.PI * 2) % (Math.PI * 2); return [(1 - q / (Math.PI * 2)) * (d?.around ?? 1), d ? (unY(p.y) - d.from) / (d.to - d.from) : 0]; }
    const q = (Math.atan2(p.z - f.armZ, p.y - f.armY) + Math.PI * 2) % (Math.PI * 2);
    return [(q / (Math.PI * 2)) * Math.max(1, Math.round((d?.around ?? 2) / 3)), d ? (unX(Math.abs(p.x)) - 0.12) / Math.max(0.05, (d.to - d.from) * 1.2) : 0];
  };
  for (const t of w.tris) {
    const uv = t.map((c) => uvOf(c.p, t[0].part)), span = d?.around ?? 1;
    if (Math.max(...uv.map((u) => u[0])) - Math.min(...uv.map((u) => u[0])) > span / 2) for (const u of uv) if (u[0] < span / 2) u[0] += span;
    t.forEach((c, k) => { v.push({ p: c.p, c: colour[0], uv: uv[k], motif: motif(0, t[0].part !== 'torso'), part: c.part, w: 255, j: [0, 0], skin: c.skin }); n.push(c.n); });
  }
  if (v.length) out.push(Object.assign({ v, i: v.map((_, k) => k), n }, { hidden: w.hidden }));
  return out;
}

/** A scarf: a thick wrap round the neck, over the collar of whatever is under it, and two ends hanging down the chest. */
function scarf(style: Style, body: BodyShape | undefined, bone: (name: string) => number, under: Tube[]): Tube[] {
  const f = frame(body), pick = new Set([...TORSO, ...NECK].map(bone)), main = new THREE.Color(style.main), stripe = new THREE.Color(style.accent ?? style.trim), out: Tube[] = [];
  const striped = !!style.accent, coat = under.flatMap((t) => t.v.filter((p) => p.part === 'torso').map((p) => p.p));
  /** How far the body and the garment under the scarf reach in direction q, between heights lo and hi. */
  const around = (lo: number, hi: number) => {
    const pts = body ? slab(body, pick, 1, lo, hi, [0, 0], 0) : [];
    for (const p of coat) if (p.y >= lo && p.y <= hi) pts.push(p.x, p.z);
    return pts;
  };
  // The wrap sits on the shoulders, from the base of the neck to just under the chin.
  // Over a coat it rides up onto the coat's collar, so the collar does not swallow it.
  const collar = coat.reduce((m, p) => Math.max(m, p.y), -Infinity), ny = Math.max(f.neck + 0.01, collar - 0.045), rings: Point[][] = [];
  const turns: [number, number, number][] = [[ny - 0.035, 0.008, 0], [ny - 0.015, 0.03, 1], [ny + 0.02, 0.034, 2], [ny + 0.05, 0.026, 3], [ny + 0.065, 0.006, 4]];
  for (const [y, thick, k] of turns) {
    const pts = around(y - 0.03, y + 0.02);
    rings.push(Array.from({ length: SEGS + 1 }, (_, a) => {
      const q = (a / SEGS) * Math.PI * 2, r = Math.max(0.06, Math.min(0.17, pts.length ? reach(pts, q) : 0.07));
      return { p: new THREE.Vector3(Math.cos(q) * (r + thick + 0.008), y, Math.sin(q) * (r + thick + 0.01)), c: striped && k % 2 ? stripe : main, uv: [(a / SEGS) * 8, 0], motif: style.knit ? motifCode('rib') : 0, part: 'torso', w: 0, j: [bone('Spine2'), bone('Neck')] };
    }));
  }
  out.push(tube(rings, new THREE.Vector3(0, ny, 0)));
  // Two flat ends down the front, side by side, the longer one a little to the left.
  for (const [dx, len] of [[0.035, 0.2], [-0.035, 0.16]] as const) {
    const top = ny - 0.01, er: Point[][] = [];
    for (let k = 0; k <= 4; k++) {
      const y = top - (len * k) / 4, pts = around(y - 0.03, y + 0.03), front = pts.length ? reach(pts, Math.PI / 2) : 0.12, c = striped && k > 0 && k % 2 === 0 ? stripe : main;
      er.push(Array.from({ length: SEGS + 1 }, (_, a) => { const q = (a / SEGS) * Math.PI * 2; return { p: new THREE.Vector3(dx + Math.cos(q) * 0.032, y, front + 0.02 + Math.sin(q) * 0.01), c, uv: [0, 0], motif: 0, part: 'torso', w: 0, j: [bone('Spine2'), bone('Spine1')] }; }));
    }
    out.push(tube(er, er[0].reduce((c, p) => c.addScaledVector(p.p, 1 / er[0].length), new THREE.Vector3())));
  }
  return out;
}

/** The outerwear of a look as vertex data, or null for none. `bone` maps a bone name to its index in the rig; `body` fits it to the outfit under it. */
export function outerMesh(look: Appearance, bone: (name: string) => number, body?: BodyShape): OuterMesh | null {
  const coat = STYLES[look.outer], wrap = look.scarf ? STYLES[`scarf-${look.scarf}`] : undefined;
  if (!coat && !wrap) return null;
  // The same garment on the same outfit comes out the same: made once, then shared (callers only read it).
  const made = body?.key && (kept.get(body.key) ?? kept.set(body.key, new Map()).get(body.key)!), id = `${look.outer}|${look.scarf}|${look.outerColor}|${look.gender}`;
  const old = made?.get(id);
  if (old) return old;
  const fresh = make(look, coat, wrap, bone, body);
  if (made) { if (made.size > 24) made.delete(made.keys().next().value!); made.set(id, fresh); }
  return fresh;
}
const kept = new WeakMap<object, Map<string, OuterMesh>>();

/** The body vertices whose main bone is one of `bones`, sorted by height, so the nearest one is found without looking at them all. */
function sortedPart(body: BodyShape, bones: number[]): Uint16Array {
  const pick = new Set(bones), list: number[] = [];
  for (let b = 0; b < body.count; b++) if (pick.has(dominant(body, b))) list.push(b);
  return Uint16Array.from(list.sort((a, b) => body.pos[a * 3 + 1] - body.pos[b * 3 + 1]));
}
/** The vertex of `part` nearest to `p`: searches up and down from p's height and stops once the height alone is farther than the best. */
function nearest(body: BodyShape, part: Uint16Array, p: THREE.Vector3): number {
  const P = body.pos;
  let lo = 0, hi = part.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (P[part[m] * 3 + 1] < p.y) lo = m + 1; else hi = m; }
  let best = -1, bd = Infinity;
  for (let up = lo, dn = lo - 1; up < part.length || dn >= 0;) {
    const du = up < part.length ? P[part[up] * 3 + 1] - p.y : Infinity, dd = dn >= 0 ? p.y - P[part[dn] * 3 + 1] : Infinity;
    if (Math.min(du, dd) ** 2 >= bd) break;
    const b = du <= dd ? part[up++] : part[dn--], x = P[b * 3] - p.x, y = P[b * 3 + 1] - p.y, z = P[b * 3 + 2] - p.z, d = x * x + y * y + z * z;
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

function make(look: Appearance, coat: Style | undefined, wrap: Style | undefined, bone: (name: string) => number, body?: BodyShape): OuterMesh {
  const worn = coat ? build(coat, look, body, bone) : [], tubes = [...worn, ...(wrap ? scarf(wrap, body, bone, worn) : [])];
  const verts = tubes.reduce((n, t) => n + t.v.length, 0), tris = tubes.reduce((n, t) => n + t.i.length, 0);
  const out: OuterMesh = { pos: new Float32Array(verts * 3), nor: new Float32Array(verts * 3), col: new Float32Array(verts * 3), ji: new Uint8Array(verts * 4), wi: new Uint8Array(verts * 4), idx: new Uint16Array(tris), uv: new Float32Array(verts * 2), motif: new Float32Array(verts) };
  // Each part takes its skin from the body vertices of the same part only, so a sleeve never follows the chest and the chest never swings with an arm.
  const parts = body && {
    torso: sortedPart(body, [...TORSO, ...NECK, ...LEGS].map(bone)), left: sortedPart(body, [...ARM('Left'), 'LeftShoulder', 'LeftHand'].map(bone)), right: sortedPart(body, [...ARM('Right'), 'RightShoulder', 'RightHand'].map(bone)),
  };
  let v0 = 0, t0 = 0;
  const geo = new THREE.BufferGeometry();
  for (const { v, i, n: given } of tubes) {
    const pos = new Float32Array(v.length * 3);
    v.forEach((q, k) => q.p.toArray(pos, k * 3));
    if (given) geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(given.flatMap((g) => [g.x, g.y, g.z])), 3));
    else { geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(i); geo.computeVertexNormals(); }
    const nor = geo.getAttribute('normal') as THREE.BufferAttribute;
    // The first and last point of a ring are the same place: give both the same normal, so the seam does not show.
    if (!given) for (let k = 0; k < v.length; k += SEGS + 1) {
      const a = k, b = k + SEGS, n = new THREE.Vector3(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize();
      nor.setXYZ(a, n.x, n.y, n.z); nor.setXYZ(b, n.x, n.y, n.z);
    }
    v.forEach((q, k) => {
      const o = (v0 + k) * 3, w = (v0 + k) * 4;
      q.p.toArray(out.pos, o); q.c.toArray(out.col, o); out.nor[o] = nor.getX(k); out.nor[o + 1] = nor.getY(k); out.nor[o + 2] = nor.getZ(k);
      out.uv[(v0 + k) * 2] = q.uv[0]; out.uv[(v0 + k) * 2 + 1] = q.uv[1]; out.motif[v0 + k] = q.motif;
      if (q.skin) { for (let n = 0; n < 4; n++) { out.ji[w + n] = q.skin[0][n]; out.wi[w + n] = q.skin[1][n]; } return; }
      if (q.twin && k > SEGS) { const from = (v0 + k - SEGS - 1) * 4; for (let n = 0; n < 4; n++) { out.ji[w + n] = out.ji[from + n]; out.wi[w + n] = out.wi[from + n]; } return; }
      if (parts) {
        const best = nearest(body, parts[q.part], q.p);
        if (best >= 0) { out.ji[w] = body.ji[best * 2]; out.ji[w + 1] = body.ji[best * 2 + 1]; out.wi[w] = body.wi[best]; out.wi[w + 1] = 255 - body.wi[best]; return; }
      }
      out.ji[w] = q.j[0]; out.ji[w + 1] = q.j[1]; out.wi[w] = q.w; out.wi[w + 1] = 255 - q.w;
    });
    i.forEach((n, k) => { out.idx[t0 + k] = n + v0; });
    v0 += v.length; t0 += i.length;
  }
  geo.dispose();
  const hidden = tubes.find((t) => (t as Tube & { hidden?: Uint8Array }).hidden) as (Tube & { hidden?: Uint8Array }) | undefined;
  if (hidden?.hidden) out.hidden = hidden.hidden;
  return out;
}
