import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Hairstyles and beards made in code, in head sizes (the crown of the head is near y = 1, the face looks along z), like the accessories in
 * extras.ts, but in the player's own hair colour. Each one is a few flat-shaded pieces in one colour with a little shading, merged into one mesh
 * that is shared by everybody with the same style and colour. The pack's own hair stays; these are the ones the pack does not have.
 */
const C = { x: 0, y: 0.5, z: 0.05 }, R = { x: 0.6, y: 0.56, z: 0.62 };
const UP = new THREE.Vector3(0, 1, 0);

type Part = THREE.BufferGeometry;
const at = (g: Part, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Part => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const ball = (rx: number, ry = rx, rz = rx, seg = 8, rings = 6): Part => new THREE.SphereGeometry(1, seg, rings).scale(rx, ry, rz);
const block = (w: number, h: number, d: number): Part => new THREE.BoxGeometry(w, h, d);
/** A tapered rod from one point to another: `r0` wide at the start, `r1` at the end. */
function rod(r0: number, r1: number, a: [number, number, number], b: [number, number, number], seg = 5): Part {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), len = from.distanceTo(to);
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1).translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize()));
  return g.translate(from.x, from.y, from.z);
}
/** Part of a sphere round the head. Angles: `top` to `end` down from the crown, `from` and `len` round the head (0 is the left ear, the face is the middle of the half turn from 0 to π). */
function shell(s: number, top: number, end: number, from = 0, len = Math.PI * 2, dy = 0): Part {
  return new THREE.SphereGeometry(1, 12, 7, from, len, top, end - top).scale(R.x * s, R.y * s, R.z * s).translate(C.x, C.y + dy, C.z);
}
/** The hair over the top of the head, and (when `drop` is more than the hairline) down the back and the sides but never over the face. */
const hairline = Math.PI * 0.33;
function crown(s = 1, drop = 0, dy = 0): Part[] {
  const out = [shell(s, 0, hairline, 0, Math.PI * 2, dy)];
  if (drop > hairline) { const gap = 1.05; out.push(shell(s, hairline, drop, Math.PI / 2 + gap, Math.PI * 2 - 2 * gap, dy)) }
  return out;
}
/** Spikes standing out of the top and back of the head. */
function spikes(n: number, len: number, w: number): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < n; i++) {
    const t = Math.acos(1 - ((i + 0.5) / n) * 0.95), p = i * 2.399963;
    const d = new THREE.Vector3(Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p));
    if (d.z > 0.25 && d.y < 0.8) continue;
    const base = new THREE.Vector3(C.x + d.x * R.x * 0.9, C.y + d.y * R.y * 0.95, C.z + d.z * R.z * 0.9);
    out.push(rod(w, 0, [base.x, base.y, base.z], [base.x + d.x * len, base.y + d.y * len, base.z + d.z * len], 4));
  }
  return out;
}

const HAIR: Record<string, () => Part[]> = {
  'g-buzz': () => [shell(1.0, 0, Math.PI * 0.42)],
  'g-spikes': () => [...crown(1.0), ...spikes(15, 0.3, 0.1)],
  'g-quiff': () => [...crown(1.02, Math.PI * 0.5), at(ball(0.46, 0.2, 0.5), 0, 1.06, 0.33, -0.35)],
  'g-mohawk': () => {
    const out = [shell(0.98, 0, Math.PI * 0.4)];
    for (let i = 0; i < 9; i++) { const k = i / 8, z = 0.5 - k * 1.0, h = 0.26 + Math.sin(k * Math.PI) * 0.3; out.push(at(block(0.16, h, 0.17), 0, 0.98 + h / 2 - 0.1 - Math.abs(k - 0.5) * 0.12, z, (k - 0.5) * 0.5)); }
    return out;
  },
  'g-afro': () => [...crown(1.36, Math.PI * 0.74, 0.1)],
  'g-buns': () => [...crown(1.0, Math.PI * 0.48), at(ball(0.25, 0.25, 0.25, 8, 6), -0.36, 1.05, -0.08), at(ball(0.25, 0.25, 0.25, 8, 6), 0.36, 1.05, -0.08)],
  'g-sweep': () => [...crown(1.04, Math.PI * 0.5), at(ball(0.5, 0.26, 0.52), -0.16, 1.0, 0.3, -0.25, 0, 0.3), at(ball(0.3, 0.3, 0.3), 0.3, 0.9, 0.3)],
  'g-pigtails': () => {
    const out = crown(1.0, Math.PI * 0.5);
    for (const s of [-1, 1]) out.push(at(ball(0.15), s * 0.6, 0.5, -0.1), rod(0.16, 0.09, [s * 0.62, 0.42, -0.1], [s * 0.66, -0.35, -0.12], 6), at(ball(0.1, 0.12, 0.1), s * 0.66, -0.4, -0.12));
    return out;
  },
};

const BEARD: Record<string, () => Part[]> = {
  'g-goatee': () => [at(ball(0.17, 0.2, 0.12), 0, 0.02, 0.56), at(block(0.3, 0.07, 0.07), 0, 0.27, 0.64)],
  'g-cossack': () => [at(block(0.2, 0.09, 0.1), 0, 0.27, 0.64), rod(0.06, 0.02, [0.09, 0.26, 0.63], [0.46, -0.1, 0.5]), rod(0.06, 0.02, [-0.09, 0.26, 0.63], [-0.46, -0.1, 0.5])],
  'g-sideburns': () => [at(block(0.1, 0.46, 0.26), 0.55, 0.38, 0.12), at(block(0.1, 0.46, 0.26), -0.55, 0.38, 0.12)],
  'g-patch': () => [at(block(0.1, 0.1, 0.07), 0, 0.08, 0.6)],
  'g-long': () => [shell(0.98, Math.PI * 0.55, Math.PI * 0.9, Math.PI * 0.05, Math.PI * 0.9, -0.14), rod(0.3, 0.1, [0, 0.0, 0.5], [0, -0.85, 0.44], 6), at(block(0.2, 0.08, 0.07), 0, 0.27, 0.64)],
  'g-full': () => [shell(1.0, Math.PI * 0.6, Math.PI * 0.86, Math.PI * 0.12, Math.PI * 0.76, -0.12), at(block(0.3, 0.09, 0.09), 0, 0.27, 0.64), at(ball(0.3, 0.14, 0.2), 0, 0.02, 0.5)],
};

export const HAIRDO_IDS = Object.keys(HAIR), BEARD_IDS = Object.keys(BEARD);
const lit = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
lit.userData.shared = true;
/** One flat-shaded, one-colour mesh: every triangle a little lighter on top and darker below, so the shape reads even in one colour. */
function bake(parts: Part[], colour: string): THREE.Mesh {
  const base = new THREE.Color(colour), pieces = parts.map((p, k) => {
    const g = p.index ? p.toNonIndexed() : p.clone();
    g.deleteAttribute('uv'); g.computeVertexNormals();
    const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), col = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const tri = Math.floor(i / 3), jitter = (((tri * 2654435761 + k * 40503) >>> 0) % 100) / 100 * 0.1 - 0.05;
      c.copy(base).multiplyScalar(Math.max(0.55, Math.min(1.25, 0.92 + 0.16 * nor.getY(i) + jitter))).toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  const geometry = mergeGeometries(pieces, false);
  if (!geometry) throw new Error('a hairstyle has no shape');
  geometry.userData.shared = true;
  return new THREE.Mesh(geometry, lit);
}
const made = new Map<string, THREE.Mesh>();
function build(table: Record<string, () => Part[]>, id: string, colour: string, size: number): THREE.Object3D | null {
  if (!Object.hasOwn(table, id)) return null;
  const key = `${id}|${colour}`;
  let m = made.get(key);
  if (!m) made.set(key, (m = bake(table[id](), colour)));
  const own = m.clone(); own.scale.setScalar(size);
  return own;
}
/** A made hairstyle (an id of HAIRDO_IDS) in this colour, in the size of the head; null for the pack's own styles. */
export const hairdo = (id: string, colour: string, size: number) => build(HAIR, id, colour, size);
/** A made beard or moustache. */
export const beard = (id: string, colour: string, size: number) => build(BEARD, id, colour, size);
