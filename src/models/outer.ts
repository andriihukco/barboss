import * as THREE from 'three';
import type { Appearance } from './look';

/** Outerwear is drawn by the game, not taken from the model pack: tubes round the torso and the arms, skinned to the same bones as the body. */
export interface OuterMesh { pos: Float32Array; nor: Float32Array; col: Float32Array; ji: Uint8Array; wi: Uint8Array; idx: Uint16Array }

/** Torso ring: height, half-width, half-depth, and whether it is trim (fur, rib, belt). Arm ring: distance along the arm, radius, trim. */
type Ring = [number, number, number, boolean?];
interface Style { main: string; trim: string; torso: Ring[]; arm: [number, number, boolean?][]; }

/** The body measures about 0.38 wide and 0.2 deep at the chest, 0.11 across an arm; the hips are at 0.88. Every ring stands a little outside it. */
const band = <T,>(n: number, y0: number, y1: number, r: (y: number, odd: boolean) => T): T[] => Array.from({ length: n }, (_, i) => r(y0 + ((y1 - y0) * i) / (n - 1), i % 2 === 1));
const STYLES: Record<string, Style> = {
  jacket: {
    main: '#3f5f8f', trim: '#2c3f60',
    torso: [[0.8, 0.225, 0.165, true], [0.85, 0.22, 0.16, true], [0.92, 0.2, 0.15], [1.02, 0.195, 0.14], [1.12, 0.225, 0.15], [1.21, 0.232, 0.145], [1.27, 0.15, 0.11], [1.31, 0.085, 0.085], [1.35, 0.1, 0.1, true], [1.37, 0.1, 0.1, true]],
    arm: [[0.12, 0.078], [0.3, 0.07], [0.46, 0.065], [0.52, 0.066, true], [0.58, 0.066, true]],
  },
  coat: {
    main: '#a58a62', trim: '#5b4630',
    torso: [[0.68, 0.265, 0.195], [0.74, 0.25, 0.185], [0.8, 0.235, 0.17], [0.92, 0.205, 0.15], [0.95, 0.208, 0.152, true], [0.99, 0.208, 0.152, true], [1.04, 0.2, 0.15], [1.12, 0.228, 0.152], [1.21, 0.236, 0.148], [1.27, 0.16, 0.115], [1.3, 0.105, 0.1, true], [1.36, 0.13, 0.12, true], [1.38, 0.125, 0.118, true]],
    arm: [[0.12, 0.08], [0.3, 0.073], [0.46, 0.068], [0.52, 0.07, true], [0.58, 0.07, true]],
  },
  santa: {
    main: '#c8102e', trim: '#f6f3ea',
    torso: [[0.7, 0.265, 0.2, true], [0.75, 0.255, 0.19, true], [0.8, 0.24, 0.175], [0.86, 0.225, 0.165], [0.94, 0.208, 0.15], [0.97, 0.212, 0.154, true], [1.01, 0.212, 0.154, true], [1.06, 0.2, 0.15], [1.13, 0.228, 0.152], [1.21, 0.236, 0.148], [1.27, 0.16, 0.115], [1.31, 0.1, 0.1, true], [1.36, 0.115, 0.11, true], [1.38, 0.115, 0.11, true]],
    arm: [[0.12, 0.08], [0.3, 0.074], [0.45, 0.07], [0.5, 0.074, true], [0.58, 0.074, true]],
  },
  puffer: {
    main: '#d2452f', trim: '#7b261a',
    torso: [
      [0.78, 0.225, 0.17, true],
      ...band(13, 0.8, 1.24, (y, odd): Ring => { const base = y < 1.0 ? 0.225 : y < 1.1 ? 0.225 + (y - 1.0) * 0.05 : 0.23, k = odd ? 0 : 0.028; return [y, base + k, 0.16 + k * 0.7 + (y > 1.1 ? 0.0 : 0)]; }),
      [1.27, 0.155, 0.115], [1.3, 0.1, 0.1], [1.34, 0.105, 0.105, true], [1.4, 0.108, 0.108, true],
    ],
    arm: [[0.12, 0.08], ...band(9, 0.16, 0.5, (x, odd): [number, number] => [x, 0.064 + (odd ? 0 : 0.016)]), [0.54, 0.062, true], [0.58, 0.062, true]],
  },
};

const darker = (hex: string, k: number) => new THREE.Color(hex).multiplyScalar(k);
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SEGS = 14;
/** Extra room round the belly and hips: a seated or bent body pushes out and would otherwise poke through the cloth in jagged slits. */
const PAD_X = 0.03, PAD_Z = 0.04, PAD_ARM = 0.015;

interface Point { p: THREE.Vector3; c: THREE.Color; j: [number, number]; w: number }

/** A tube through rings of points; the winding is flipped when it faces inwards. */
function tube(rings: Point[][], centres: THREE.Vector3[]): { v: Point[]; i: number[] } {
  const v: Point[] = rings.flat(), i: number[] = [];
  for (let r = 0; r + 1 < rings.length; r++) for (let a = 0; a < SEGS; a++) {
    const a0 = r * SEGS + a, a1 = r * SEGS + ((a + 1) % SEGS), b0 = (r + 1) * SEGS + a, b1 = (r + 1) * SEGS + ((a + 1) % SEGS);
    i.push(a0, a1, b1, a0, b1, b0);
  }
  // Which way does the first face look? Outwards means away from the centre of its ring.
  const [t0, t1, t2] = [v[i[0]].p, v[i[1]].p, v[i[2]].p], n = new THREE.Vector3().subVectors(t1, t0).cross(new THREE.Vector3().subVectors(t2, t0));
  const mid = new THREE.Vector3().add(t0).add(t1).add(t2).divideScalar(3).sub(centres[0]);
  if (n.dot(mid) < 0) for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]];
  return { v, i };
}

/** The outerwear of a look as vertex data, or null for none. `bone` maps a bone name to its index in the rig. */
export function outerMesh(look: Appearance, bone: (name: string) => number): OuterMesh | null {
  const style = STYLES[look.outer];
  if (!style) return null;
  const main = look.outerColor || style.main, trim = look.outerColor && look.outer !== 'santa' ? darker(look.outerColor, 0.62) : new THREE.Color(style.trim), mainC = new THREE.Color(main);
  const g = look.gender === 'female' ? 0.94 : 1, hips = bone('Hips'), top = bone('Spine2'), tubes: { v: Point[]; i: number[] }[] = [];

  // The body of the garment, from the hem up: the hem follows the hips, the chest follows the spine.
  const rings: Point[][] = [], centres: THREE.Vector3[] = [];
  for (const [y, rx, rz, isTrim] of style.torso) {
    const t = smooth(0.84, 1.18, y), colour = (isTrim ? trim : mainC).clone();
    rings.push(Array.from({ length: SEGS }, (_, a) => { const q = (a / SEGS) * Math.PI * 2; return { p: new THREE.Vector3(Math.cos(q) * (rx + PAD_X) * g, y, 0.005 + Math.sin(q) * (rz + PAD_Z) * g), c: colour, j: [hips, top] as [number, number], w: Math.round(255 * (1 - t)) }; }));
    centres.push(new THREE.Vector3(0, y, 0.005));
  }
  tubes.push(tube(rings, centres));

  // Sleeves, one for each side, to the wrist.
  for (const s of [1, -1]) {
    const upper = bone(s > 0 ? 'LeftArm' : 'RightArm'), fore = bone(s > 0 ? 'LeftForeArm' : 'RightForeArm'), ar: Point[][] = [], ac: THREE.Vector3[] = [];
    for (const [x, r, isTrim] of style.arm) {
      const colour = (isTrim ? trim : mainC).clone(), t = smooth(0.34, 0.46, x);
      ar.push(Array.from({ length: SEGS }, (_, a) => { const q = (a / SEGS) * Math.PI * 2; return { p: new THREE.Vector3(s * x, 1.225 + Math.cos(q) * (r + PAD_ARM) * g, Math.sin(q) * (r + PAD_ARM) * g), c: colour, j: [upper, fore] as [number, number], w: Math.round(255 * (1 - t)) }; }));
      ac.push(new THREE.Vector3(s * x, 1.225, 0));
    }
    tubes.push(tube(ar, ac));
  }

  const verts = tubes.reduce((n, t) => n + t.v.length, 0), tris = tubes.reduce((n, t) => n + t.i.length, 0);
  const out: OuterMesh = { pos: new Float32Array(verts * 3), nor: new Float32Array(verts * 3), col: new Float32Array(verts * 3), ji: new Uint8Array(verts * 4), wi: new Uint8Array(verts * 4), idx: new Uint16Array(tris) };
  let v0 = 0, t0 = 0;
  const geo = new THREE.BufferGeometry();
  for (const { v, i } of tubes) {
    const pos = new Float32Array(v.length * 3);
    v.forEach((q, k) => q.p.toArray(pos, k * 3));
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(i); geo.computeVertexNormals();
    const nor = geo.getAttribute('normal');
    v.forEach((q, k) => {
      const o = (v0 + k) * 3, w = (v0 + k) * 4;
      q.p.toArray(out.pos, o); q.c.toArray(out.col, o); out.nor[o] = nor.getX(k); out.nor[o + 1] = nor.getY(k); out.nor[o + 2] = nor.getZ(k);
      out.ji[w] = q.j[0]; out.ji[w + 1] = q.j[1]; out.wi[w] = q.w; out.wi[w + 1] = 255 - q.w;
    });
    i.forEach((n, k) => { out.idx[t0 + k] = n + v0; });
    v0 += v.length; t0 += i.length;
  }
  geo.dispose();
  return out;
}
