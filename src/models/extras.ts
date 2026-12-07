import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const mat = (color: string, glow = false) => (glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color }));
/** Accessories in head sizes: the crown of the head is near y = 1, the face looks along z. */
const MAKE: Record<string, () => THREE.Group> = {
  vinok: () => {
    const g = new THREE.Group(), leaf = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.06, 6, 20).rotateX(Math.PI / 2), mat('#3f7d3a')), petal = new THREE.SphereGeometry(0.12, 7, 5), tones = ['#d8263f', '#f4c63d', '#f7f2e8', '#3f6fc4', '#ef7fa4'].map((c) => mat(c));
    g.add(leaf);
    for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2, f = new THREE.Mesh(petal, tones[i % 5]); f.position.set(Math.sin(a) * 0.66, 0.05, Math.cos(a) * 0.66); f.scale.y = 0.75; g.add(f); }
    g.position.set(0, 0.86, 0.07); g.rotation.x = -0.12;
    return g;
  },
  ears: () => {
    const g = new THREE.Group(), out = new THREE.ConeGeometry(0.2, 0.4, 4).rotateY(Math.PI / 4).scale(1, 1, 0.45), inner = new THREE.ConeGeometry(0.12, 0.26, 4).rotateY(Math.PI / 4).scale(1, 1, 0.45);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(out, mat('#2a2326')), i = new THREE.Mesh(inner, mat('#f0a3b5')); i.position.set(0, -0.04, 0.06); e.add(i); e.position.set(s * 0.34, 1.16, 0.12); e.rotation.z = -s * 0.28; g.add(e); }
    return g;
  },
  horns: () => {
    const g = new THREE.Group(), m = mat('#b3123d');
    for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 8), m); a.position.set(s * 0.32, 1.14, 0.22); a.rotation.set(0.15, 0, -s * 0.4); g.add(a); }
    return g;
  },
  crown: () => {
    const g = new THREE.Group(), gold = mat('#f0bd3a'), band = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.46, 0.2, 18, 1, true), gold), gem = mat('#c8102e');
    gold.side = THREE.DoubleSide; g.add(band);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, t = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 4), gold), b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), gem); t.position.set(Math.sin(a) * 0.49, 0.22, Math.cos(a) * 0.49); t.rotation.y = a; b.position.set(Math.sin(a) * 0.5, 0.02, Math.cos(a) * 0.5); g.add(t, b); }
    g.position.set(0, 1.08, 0.07);
    return g;
  },
  'santa-hat': () => {
    const g = new THREE.Group(), red = mat('#c8102e'), white = mat('#f6f3ea');
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.95, 12), red); cone.position.set(0, 1.42, -0.06); cone.rotation.x = -0.28;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), white); ball.position.set(0, 0.5, 0); cone.add(ball);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.1, 6, 18).rotateX(Math.PI / 2), white); brim.position.set(0, 0.98, 0.04); brim.rotation.x = -0.12;
    g.add(cone, brim);
    return g;
  },
  antlers: () => {
    const g = new THREE.Group(), wood = mat('#6b4a2b');
    for (const s of [-1, 1]) {
      const a = new THREE.Group(), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.62, 6), wood); stem.position.y = 0.31; a.add(stem);
      for (const [y, l] of [[0.26, 0.3], [0.46, 0.24]] as const) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, l, 6), wood); t.position.set(s * 0.1, y + 0.08, 0.02); t.rotation.z = -s * 0.9; a.add(t); }
      a.position.set(s * 0.3, 1.0, 0.05); a.rotation.z = -s * 0.35; g.add(a);
    }
    return g;
  },
  snowflake: () => {
    const g = new THREE.Group(), m = mat('#d6efff', true);
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.05), m); b.rotation.z = (i * Math.PI) / 3; g.add(b); }
    g.position.set(0, 1.55, 0.05);
    return g;
  },
  halo: () => { const g = new THREE.Group(), r = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 28).rotateX(Math.PI / 2), mat('#ffe08a', true)); r.position.set(0, 1.5, 0.05); r.rotation.x = 0.12; g.add(r); return g; },
};
/** One mesh with one geometry (every part carries its colour in the vertices) and one of four shared materials: an accessory is a single draw, and its wearers share all of it. */
const SHARED = { lit: new THREE.MeshLambertMaterial({ vertexColors: true }), litBoth: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }), glowBoth: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) };
for (const m of Object.values(SHARED)) m.userData.shared = true;
export function flatten(root: THREE.Object3D): THREE.Mesh {
  root.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = []; let glow = false, both = false;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshLambertMaterial | THREE.MeshBasicMaterial, g = m.geometry.clone().applyMatrix4(m.matrixWorld), n = g.getAttribute('position').count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) mat.color.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    glow ||= mat instanceof THREE.MeshBasicMaterial; both ||= mat.side === THREE.DoubleSide;
    parts.push(g);
  });
  const geometry = mergeGeometries(parts, false);
  if (!geometry) throw new Error('an accessory has no shape');
  geometry.userData.shared = true;
  return new THREE.Mesh(geometry, glow ? (both ? SHARED.glowBoth : SHARED.glow) : both ? SHARED.litBoth : SHARED.lit);
}
const made = new Map<string, THREE.Object3D>();
/** The ids of every accessory. */
export const EXTRA_IDS = Object.keys(MAKE);
/** Shapes are shared between everybody who wears them: a wearer gets a clone that points at the same geometry and material. */
export function extra(id: string, size: number): THREE.Object3D | null {
  if (!Object.hasOwn(MAKE, id)) return null;
  let g = made.get(id);
  if (!g) made.set(id, (g = flatten(MAKE[id]())));
  const own = g.clone(); own.scale.setScalar(size);
  return own;
}
