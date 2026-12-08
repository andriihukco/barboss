import * as THREE from 'three';
import { motifCode, type Motif } from './patterns';
import type { PetWear } from './pets';

/**
 * Size and place of the two parts a pet's clothes hang on, as the model pack measures them, and the points of their meshes: a jumper
 * and a scarf are measured ring by ring on the pet itself, so they sit on a corgi and on a labrador alike.
 */
export interface PetFit {
  body: { min: number[]; size: number[] };
  head: { min: number[]; size: number[]; /** Height of the skull where a hat sits, without the ears: the box top is too high on pets with tall ears. */ crown?: number };
  bodyPts?: ArrayLike<number>; headPts?: ArrayLike<number>;
}
/** One piece of clothing as vertex data, skinned to the body (0) or the head (1); `blend` gives part of it to the head, so a scarf follows the neck half-way. */
export interface WearPiece { geo: THREE.BufferGeometry; colour: string; bone: 0 | 1; blend?: number }

const SEGS = 16;
interface Coat { main: string; trim: string; motif?: Motif; puff?: number; hood?: boolean }
const COATS: Record<string, Coat> = {
  sweater: { main: '#3f6fc4', trim: '#2a4a8a', motif: 'rib' },
  hoodie: { main: '#7a8088', trim: '#4f555c', hood: true },
  xmas: { main: '#c8102e', trim: '#f6f3ea', motif: 'trees' },
  snow: { main: '#1f4f8a', trim: '#f6f3ea', motif: 'snow' },
  dots: { main: '#24262b', trim: '#1a1b1f', motif: 'dots' },
  raincoat: { main: '#f2c230', trim: '#d9a51a', hood: true },
  puffer: { main: '#d2452f', trim: '#7b261a', puff: 0.014 },
};
const SCARVES: Record<string, { colours: string[]; motif?: Motif; bandana?: boolean }> = {
  red: { colours: ['#c8102e'] }, blue: { colours: ['#2f6fc4'] }, green: { colours: ['#2f7a3f'] },
  stripe: { colours: ['#c8102e', '#f6f3ea', '#2f7a3f', '#f6f3ea'] }, knit: { colours: ['#e0a93b'], motif: 'rib' },
  bandana: { colours: ['#b3123d'], motif: 'dots', bandana: true },
};

/** The points of `pts` within `half` of `z`, as x and y round the middle of the slab. */
function slab(pts: ArrayLike<number>[], z: number, half: number): { xy: number[]; cy: number } {
  const xy: number[] = []; let lo = Infinity, hi = -Infinity;
  for (const p of pts) for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 2] - z) <= half) { xy.push(p[i], p[i + 1]); lo = Math.min(lo, p[i + 1]); hi = Math.max(hi, p[i + 1]); }
  const cy = (lo + hi) / 2;
  for (let i = 1; i < xy.length; i += 2) xy[i] -= cy;
  return { xy, cy };
}
const reach = (xy: number[], q: number) => { const c = Math.cos(q), s = Math.sin(q); let best = 0; for (let i = 0; i < xy.length; i += 2) best = Math.max(best, xy[i] * c + xy[i + 1] * s); return best; };

/** A tube along the pet's length through rings at `z`, each round its own middle, with the design laid on it. */
function zTube(rings: { z: number; cy: number; r: (q: number) => number }[], design = 0, around = 3, along = 1): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], motif: number[] = [], idx: number[] = [], n = SEGS + 1;
  rings.forEach(({ z, cy, r }, k) => {
    for (let a = 0; a <= SEGS; a++) { const q = (a / SEGS) * Math.PI * 2, d = r(q); pos.push(Math.cos(q) * d, cy + Math.sin(q) * d, z); // On a body that lies along z, "up" in a design runs round the ring, so motifs stand upright on the pet's sides.
      uv.push((k / Math.max(1, rings.length - 1)) * along, (a / SEGS) * around); motif.push(design); }
  });
  for (let k = 0; k + 1 < rings.length; k++) for (let a = 0; a < SEGS; a++) { const a0 = k * n + a, b0 = a0 + n; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
  // Faces look outwards: away from the middle of their ring.
  const v = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), [p0, p1, p2] = [v(idx[0]), v(idx[1]), v(idx[2])];
  const face = new THREE.Vector3().subVectors(p1, p0).cross(new THREE.Vector3().subVectors(p2, p0)), out = p0.clone().sub(new THREE.Vector3(0, rings[0].cy, p0.z));
  if (face.dot(out) < 0) for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('wearUv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('wearMotif', new THREE.Float32BufferAttribute(motif, 1));
  return g;
}
/** The plain elliptical tube used when a pet's mesh is not at hand (tests). */
const box = (rx: number, ry: number) => (q: number) => (rx * ry) / Math.hypot(ry * Math.cos(q), rx * Math.sin(q));

/** The pieces a pet wears, drawn to measure from its body and head. */
export function petWearPieces(fit: PetFit, wear: PetWear): WearPiece[] {
  const { body, head } = fit, out: WearPiece[] = [], bc = body.min[1] + body.size[1] / 2, bw = body.size[0] / 2 + 0.025, bh = body.size[1] / 2 + 0.025;
  // The neck is measured on the body alone: the head's slab holds the ears.
  const bodyOnly = fit.bodyPts ? [fit.bodyPts] : [];
  /** A ring measured at `z`: `pad` outside the pet, or the box when there is nothing to measure. */
  const ring = (pts: ArrayLike<number>[], z: number, pad: number, half = 0.035) => {
    const s = pts.length ? slab(pts, z, half) : { xy: [], cy: bc };
    return s.xy.length ? { z, cy: s.cy, r: (q: number) => reach(s.xy, q) + pad } : { z, cy: bc, r: (q: number) => box(bw, bh)(q) + pad - 0.02 };
  };
  const coat = COATS[wear.coat];
  if (coat) {
    // A jumper from the hips to the neck, with a rib at each end; the legs come out underneath.
    const z0 = body.min[2] + body.size[2] * 0.16, z1 = Math.max(z0 + 0.1, head.min[2] + 0.02), rings = Array.from({ length: 8 }, (_, k) => z0 + ((z1 - z0) * k) / 7);
    const loft = coat.puff ? 0.022 : 0.014;
    out.push({ geo: zTube(rings.map((z, k) => ring(bodyOnly, z, loft + (coat.puff && k % 2 ? coat.puff : 0))), coat.motif ? motifCode(coat.motif) : 0, coat.motif === 'rib' ? 1 : 4, coat.motif === 'rib' ? 6 : 2), colour: coat.main, bone: 0 });
    for (const [a, b] of [[z0 - 0.012, z0 + 0.025], [z1 - 0.025, z1 + 0.012]]) out.push({ geo: zTube([ring(bodyOnly, a, loft + 0.006), ring(bodyOnly, b, loft + 0.006)], motifCode('rib'), 1, 3), colour: coat.trim, bone: 0 });
    // A hood lies folded on the back of the neck.
    if (coat.hood) { const s = ring(bodyOnly, z1 - 0.03, 0); out.push({ geo: new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(s.r(0) * 0.75, s.r(Math.PI / 2) * 0.55, 0.07).translate(0, s.cy + s.r(Math.PI / 2) * 0.55, z1 - 0.06), colour: coat.trim, bone: 0 }); }
  }
  const scarf = SCARVES[wear.scarf];
  if (scarf) {
    // Wound round the neck, where the head meets the body, skinned half to each, so it stays on the neck when the head turns or dips.
    // Over a jumper it sits on the jumper's collar.
    const zn = head.min[2] + 0.04, w = 0.075, over = coat ? 0.026 : 0, cols = scarf.colours, step = w / cols.length;
    cols.forEach((c, i) => {
      const za = zn - w / 2 + i * step, zb = za + step, fat = (z: number) => over + 0.016 + 0.024 * Math.sin(((z - (zn - w / 2)) / w) * Math.PI);
      out.push({ geo: zTube([za, (za + zb) / 2, zb].map((z) => ring(bodyOnly, z, fat(z), 0.04)), scarf.motif ? motifCode(scarf.motif) : 0, 6, 1), colour: c, bone: 0, blend: 0.5 });
    });
    const front = ring(bodyOnly, zn, 0.02 + over, 0.04), drop = front.r(-Math.PI / 2);
    if (scarf.bandana) {
      // A triangle of cloth under the chin.
      out.push({ geo: new THREE.ConeGeometry(drop * 0.75, drop * 1.1, 3).rotateX(Math.PI).rotateY(Math.PI / 6).scale(1, 1, 0.35).translate(0, front.cy - drop - drop * 0.3, zn + 0.03), colour: cols[0], bone: 0, blend: 0.3 });
    } else {
      // One end hangs down the chest.
      out.push({ geo: new THREE.BoxGeometry(0.045, drop * 0.9, 0.022).translate(drop * 0.35, front.cy - drop - drop * 0.35, zn + 0.035), colour: cols[cols.length > 1 ? 1 : 0], bone: 0, blend: 0.25 });
    }
  }
  const top = head.crown ?? head.min[1] + head.size[1], cz = head.min[2] + head.size[2] * 0.42, s = head.size[0] * 0.42;
  if (wear.hat === 'cap') {
    out.push({ geo: new THREE.SphereGeometry(s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 1.05).translate(0, top - 0.025, cz), colour: '#2f6fc4', bone: 1 });
    out.push({ geo: new THREE.BoxGeometry(s * 1.5, 0.018, s * 0.9).translate(0, top - 0.03, cz + s * 1.1), colour: '#1d4a8a', bone: 1 });
  } else if (wear.hat === 'santa') {
    out.push({ geo: new THREE.ConeGeometry(s * 0.95, s * 2.2, 10).rotateX(-0.35).translate(0, top + s * 0.8, cz - s * 0.25), colour: '#c8102e', bone: 1 });
    out.push({ geo: new THREE.TorusGeometry(s * 0.95, s * 0.2, 6, 14).rotateX(Math.PI / 2).translate(0, top - 0.005, cz), colour: '#f6f3ea', bone: 1 });
    out.push({ geo: new THREE.SphereGeometry(s * 0.28, 8, 6).translate(0, top + s * 1.7, cz - s * 0.78), colour: '#f6f3ea', bone: 1 });
  } else if (wear.hat === 'beanie') {
    out.push({ geo: new THREE.SphereGeometry(s, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1).translate(0, top - 0.03, cz), colour: '#2f7a3f', bone: 1 });
    out.push({ geo: new THREE.CylinderGeometry(s * 1.04, s * 1.06, s * 0.35, 12, 1, true).translate(0, top - 0.02, cz), colour: '#f6f3ea', bone: 1 });
    out.push({ geo: new THREE.SphereGeometry(s * 0.3, 8, 6).translate(0, top + s * 0.95, cz), colour: '#f6f3ea', bone: 1 });
  } else if (wear.hat === 'bow') {
    const loop = new THREE.ConeGeometry(s * 0.32, s * 0.6, 6).rotateZ(Math.PI / 2).scale(1, 1, 0.5);
    for (const k of [-1, 1]) out.push({ geo: loop.clone().rotateZ(k > 0 ? Math.PI : 0).translate(s * 0.55 + k * s * 0.3, top + s * 0.05, cz + s * 0.2), colour: '#e8457a', bone: 1 });
    out.push({ geo: new THREE.SphereGeometry(s * 0.14, 8, 6).translate(s * 0.55, top + s * 0.05, cz + s * 0.2), colour: '#c42e62', bone: 1 });
    loop.dispose();
  } else if (wear.hat === 'party') {
    out.push({ geo: new THREE.ConeGeometry(s * 0.55, s * 1.6, 10).rotateZ(-0.2).translate(s * 0.15, top + s * 0.7, cz), colour: '#3fb6a8', bone: 1 });
    out.push({ geo: new THREE.SphereGeometry(s * 0.2, 8, 6).translate(s * 0.31, top + s * 1.5, cz), colour: '#f28ab8', bone: 1 });
  }
  return out;
}
