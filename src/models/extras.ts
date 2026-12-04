import * as THREE from 'three';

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
  halo: () => { const g = new THREE.Group(), r = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 28).rotateX(Math.PI / 2), mat('#ffe08a', true)); r.position.set(0, 1.5, 0.05); r.rotation.x = 0.12; g.add(r); return g; },
};
const made = new Map<string, THREE.Group>();
/** Shapes are shared between everybody who wears them. */
export function extra(id: string, size: number): THREE.Object3D | null {
  if (!Object.hasOwn(MAKE, id)) return null;
  let g = made.get(id);
  if (!g) made.set(id, (g = new THREE.Group().add(MAKE[id]())));
  const own = g.clone(); own.scale.setScalar(size);
  return own;
}
