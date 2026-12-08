import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALF_D, type Doorway } from '../game/layout';
import type { DoorMaterial } from '../game/plan-types';

const cache = new Map<string, THREE.MeshLambertMaterial>();
/** Lambert, not Standard: a door is flat shapes, and every Standard material costs a heavier shader on every frame. `metal` and `rough` are kept so the callers read the same. */
const mat = (color: string, o: { metal?: number; rough?: number; alpha?: number } = {}): THREE.MeshLambertMaterial => {
  const key = `${color}${o.metal ?? 0}${o.rough ?? 0.8}${o.alpha ?? 1}`;
  let m = cache.get(key);
  if (!m) { m = new THREE.MeshLambertMaterial({ color: o.metal ? new THREE.Color(color).multiplyScalar(1.1) : color, transparent: (o.alpha ?? 1) < 1, opacity: o.alpha ?? 1, depthWrite: (o.alpha ?? 1) >= 1 }); cache.set(key, m); }
  return m;
};

/**
 * One door in one doorway: the frame, and a leaf. A sliding leaf (the default) stands beside the opening, against the wall. With `swing` the leaf
 * hangs on its left post and is returned as the child group `userData.hinge`, closed in the opening, to be turned by a SwingDoor.
 */
export function buildDoor(d: Doorway, material: DoorMaterial, swing = false): THREE.Group {
  const g = new THREE.Group(), w = d.to - d.from, h = d.h, thick = d.axis === 'x' && d.at === -HALF_D ? 0.3 : 0.12;
  const box = (m: THREE.Material, bw: number, bh: number, bd: number, x: number, y: number, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh;
  };
  const trim = material === 'metal' || material === 'glass' || material === 'frosted' ? mat('#9aa1a8', { metal: 0.7, rough: 0.4 }) : material === 'oak' ? mat('#33200f') : mat('#6e4527');
  // The frame: two posts and a lintel, a little deeper than the wall.
  for (const side of [-1, 1]) box(trim, 0.07, h, thick + 0.02, side * (w / 2 + 0.035), h / 2, 0);
  box(trim, w + 0.14, 0.08, thick + 0.02, 0, h + 0.04, 0);
  if (material !== 'frame') {
    const lw = w - 0.02, lh = h - 0.05, z = thick / 2 + 0.04, x = w / 2 + lw / 2 + 0.05, y = lh / 2 + 0.03, hx = swing ? 0.38 : -0.38;
    const leaf = new THREE.Group();
    if (swing) { const hinge = new THREE.Group(); hinge.position.set(-w / 2 + 0.02, 0, 0); hinge.userData.hinge = true; leaf.position.set(lw / 2 + 0.015, y, 0); hinge.add(leaf); g.add(hinge); } else { leaf.position.set(x, y, z); g.add(leaf); }
    const part = (m: THREE.Material, bw: number, bh: number, bd: number, px: number, py: number, pz: number) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); mesh.position.set(px, py, pz); mesh.castShadow = true; leaf.add(mesh); };
    const handle = mat('#e0b25a', { metal: 0.9, rough: 0.3 }), steel = mat('#d7dbe0', { metal: 0.95, rough: 0.25 }), brass = mat('#c79a4e', { metal: 0.85, rough: 0.35 });
    const clear = mat('#a9dff0', { alpha: 0.3, rough: 0.05 }), milk = mat('#e6f3f6', { alpha: 0.78, rough: 0.9 });
    if (material === 'wood') {
      // Walnut below, a glass light above in a brass bead, two raised panels under it.
      const base = mat('#9a6a3f'), inset = mat('#7c5230');
      part(base, lw, lh, 0.045, 0, 0, 0);
      part(clear, lw * 0.64, lh * 0.38, 0.016, 0, lh * 0.2, 0);
      for (const f of [-1, 1]) for (const [bw, bh, py] of [[lw * 0.68, 0.035, lh * 0.2 + lh * 0.19], [lw * 0.68, 0.035, lh * 0.2 - lh * 0.19]] as const) part(brass, bw, bh, 0.012, 0, py, f * 0.027);
      for (const f of [-1, 1]) for (const py of [-lh * 0.3]) part(inset, lw * 0.68, lh * 0.26, 0.012, 0, py, f * 0.027);
      for (const f of [-1, 1]) part(handle, 0.025, 0.14, 0.03, hx * lw, -lh * 0.02, f * 0.05);
    } else if (material === 'oak') {
      // Dark panelled oak with a brass push plate and a small brass kick plate.
      const base = mat('#4a2f1e'), inset = mat('#3a2316');
      part(base, lw, lh, 0.045, 0, 0, 0);
      for (const f of [-1, 1]) for (const py of [-lh * 0.24, lh * 0.22]) part(inset, lw * 0.68, lh * 0.36, 0.012, 0, py, f * 0.027);
      for (const f of [-1, 1]) { part(brass, 0.14, 0.3, 0.012, hx * lw, -lh * 0.02, f * 0.03); part(handle, 0.025, 0.14, 0.03, hx * lw, -lh * 0.02, f * 0.05); part(brass, lw * 0.9, 0.12, 0.012, 0, -lh / 2 + 0.08, f * 0.028); }
    } else if (material === 'metal') {
      // Brushed steel with a round glass porthole.
      part(mat('#8a9096', { metal: 0.8, rough: 0.35 }), lw, lh, 0.04, 0, 0, 0);
      for (let i = 0; i < 3; i++) part(mat('#6d737a', { metal: 0.7, rough: 0.45 }), lw * 0.9, 0.05, 0.012, 0, -lh * 0.36 + i * lh * 0.2, 0.026);
      const port = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 8).rotateX(Math.PI / 2), clear); port.position.set(0, lh * 0.22, 0); leaf.add(port);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.044, 8).rotateX(Math.PI / 2), steel); ring.position.set(0, lh * 0.22, 0); leaf.add(ring);
      for (const f of [-1, 1]) part(steel, 0.03, 0.5, 0.03, hx * lw, 0, f * 0.07);
    } else {
      // Glass: a steel frame round one pane, and a walnut kick rail so the door has weight.
      const aluminium = mat('#aab0b6', { metal: 0.7, rough: 0.35 }), pane = material === 'glass' ? clear : milk, rail = mat('#6e4527');
      part(pane, lw - 0.1, lh - 0.42, 0.012, 0, 0.16, 0);
      // Frosted band at ~1.05 m: makes the glass readable as a surface, not open air.
      if (material === 'glass') part(milk, lw - 0.1, 0.22, 0.016, 0, 1.05 - lh / 2 - 0.03, 0);
      for (const s of [-1, 1]) part(aluminium, 0.06, lh, 0.04, s * (lw / 2 - 0.03), 0, 0);
      part(aluminium, lw, 0.06, 0.04, 0, lh / 2 - 0.03, 0);
      part(rail, lw, 0.36, 0.05, 0, -lh / 2 + 0.18, 0); part(brass, lw - 0.1, 0.025, 0.055, 0, -lh / 2 + 0.375, 0);
      // The pulls sit on the latch stile: a bar standing free in the middle of the glass reads as a panel that should not be there.
      for (const f of [-1, 1]) part(steel, 0.025, 0.55, 0.03, Math.sign(hx) * (lw / 2 - 0.03), 0, f * 0.045);
    }
    // The rail the leaf hangs on.
    if (!swing) box(mat('#2b2b2f', { metal: 0.6, rough: 0.5 }), w + lw + 0.2, 0.05, 0.05, lw / 2, h + 0.1, z);
  }
  return mergeByMaterial(g);
}

/** A door is a few dozen boxes: one mesh per material instead, so it costs a handful of draw calls and the glass is the only thing blended. */
function mergeByMaterial(g: THREE.Group): THREE.Group {
  g.updateMatrixWorld(true);
  const hinge = g.children.find((c) => c.userData.hinge) as THREE.Group | undefined, inv = hinge ? hinge.matrixWorld.clone().invert() : null;
  const frame = new Map<THREE.Material, THREE.BufferGeometry[]>(), leaf = new Map<THREE.Material, THREE.BufferGeometry[]>(), meshes: THREE.Mesh[] = [];
  g.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
  for (const m of meshes) {
    let p: THREE.Object3D | null = m, onLeaf = false;
    while (p) { if (p === hinge) onLeaf = true; p = p.parent; }
    const geo = m.geometry.clone().applyMatrix4(onLeaf ? inv!.clone().multiply(m.matrixWorld) : m.matrixWorld); geo.deleteAttribute('uv');
    const by = onLeaf ? leaf : frame, list = by.get(m.material as THREE.Material) ?? []; list.push(geo); by.set(m.material as THREE.Material, list);
  }
  const out = new THREE.Group(), fill = (to: THREE.Group, by: Map<THREE.Material, THREE.BufferGeometry[]>) => {
    for (const [material, list] of by) { const merged = new THREE.Mesh(mergeGeometries(list), material); merged.castShadow = !(material as THREE.Material).transparent; merged.receiveShadow = true; to.add(merged); }
  };
  fill(out, frame);
  if (hinge) { const turn = new THREE.Group(); turn.position.copy(hinge.position); turn.userData.hinge = true; fill(turn, leaf); out.add(turn); }
  return out;
}
