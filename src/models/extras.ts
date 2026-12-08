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
  beanie: () => {
    const g = new THREE.Group(), red = mat('#c8102e'), white = mat('#f6f3ea');
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.67, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), red); dome.scale.set(1, 1.02, 1); dome.position.y = 0.74;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.71, 0.22, 16, 1, true), white); cuff.position.y = 0.78;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.64, 0.08, 16, 1, true), white); stripe.position.y = 1.08;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), white); pom.position.y = 1.44;
    white.side = THREE.DoubleSide; g.add(dome, cuff, stripe, pom); g.position.z = 0.04;
    return g;
  },
  beret: () => {
    const g = new THREE.Group(), m = mat('#24262b'), top = new THREE.Mesh(new THREE.SphereGeometry(0.74, 16, 6), m), stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.1, 6), m);
    top.scale.set(1, 0.3, 1); stalk.position.y = 0.2; top.add(stalk);
    g.add(top); g.position.set(-0.05, 1.03, 0.03); g.rotation.set(-0.1, 0, 0.2);
    return g;
  },
  'top-hat': () => {
    const g = new THREE.Group(), black = mat('#1e1a18'), band = mat('#b3123d');
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.42, 0.72, 16), black); crown.position.y = 1.38;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.05, 20), black); brim.position.y = 1.03;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.12, 16), band); ribbon.position.y = 1.12; ribbon.scale.setScalar(1.02);
    g.add(crown, brim, ribbon); g.rotation.z = -0.06; g.position.z = 0.03;
    return g;
  },
  'party-hat': () => {
    const g = new THREE.Group(), cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.72, 12), mat('#3fb6a8')), band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.1, 12), mat('#f4c63d')), pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat('#f28ab8'));
    band.position.y = -0.12; pom.position.y = 0.38; cone.add(band, pom);
    for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), mat(i % 2 ? '#f6f3ea' : '#f28ab8')), a = i * 1.3; d.position.set(Math.sin(a) * 0.2, 0.05 + (i % 3) * 0.12 - 0.1, Math.cos(a) * 0.2 * (1 - i * 0.05)); cone.add(d); }
    cone.position.set(0.12, 1.36, 0.05); cone.rotation.z = -0.22; g.add(cone);
    return g;
  },
  bow: () => {
    const g = new THREE.Group(), m = mat('#e8457a'), loop = new THREE.ConeGeometry(0.16, 0.3, 6).rotateZ(Math.PI / 2).scale(1, 1, 0.5);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(loop, m); l.position.x = s * 0.15; l.rotation.z = s > 0 ? Math.PI : 0; g.add(l); }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat('#c42e62')); g.add(knot);
    g.position.set(0.4, 1.02, 0.14); g.rotation.set(0.2, 0.3, -0.4); g.scale.setScalar(1.8);
    return g;
  },
  flower: () => {
    const g = new THREE.Group(), petal = new THREE.SphereGeometry(0.1, 8, 5), white = mat('#f7f2e8');
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, p = new THREE.Mesh(petal, white); p.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0); p.scale.set(1.2, 0.7, 0.4); p.rotation.z = a; g.add(p); }
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat('#f4c63d')); heart.position.z = 0.03; g.add(heart);
    for (const s of [-1, 1]) { const leaf = new THREE.Mesh(petal, mat('#3f7d3a')); leaf.position.set(s * 0.17, -0.16, -0.02); leaf.scale.set(1.1, 0.5, 0.3); leaf.rotation.z = s * 0.7; g.add(leaf); }
    g.position.set(0.5, 0.92, 0.22); g.rotation.y = 0.9; g.scale.setScalar(1.8);
    return g;
  },
  earmuffs: () => {
    const g = new THREE.Group(), fur = mat('#f2c2d4'), arc = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.04, 6, 20, Math.PI), mat('#d86b94'));
    arc.position.set(0, 0.42, 0.04); g.add(arc);
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), fur); m.scale.set(0.55, 1, 1); m.position.set(s * 0.7, 0.42, 0.04); g.add(m); }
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
