import * as THREE from 'three';
import { DOORWAYS, HALF_D, type Doorway } from '../game/layout';
import type { DoorMaterial } from '../game/plan-types';

const cache = new Map<string, THREE.MeshStandardMaterial>();
const mat = (color: string, o: { metal?: number; rough?: number; alpha?: number } = {}): THREE.MeshStandardMaterial => {
  const key = `${color}${o.metal ?? 0}${o.rough ?? 0.8}${o.alpha ?? 1}`;
  let m = cache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, metalness: o.metal ?? 0, roughness: o.rough ?? 0.8, transparent: (o.alpha ?? 1) < 1, opacity: o.alpha ?? 1, depthWrite: (o.alpha ?? 1) >= 1 }); cache.set(key, m); }
  return m;
};

/**
 * One door in one doorway. Every door slides: the leaf hangs on a rail and stands beside the opening, against the wall, so it never closes the way
 * (the plan checker and the guests' paths ignore doors).
 */
export function buildDoor(d: Doorway, material: DoorMaterial): THREE.Group {
  const g = new THREE.Group(), w = d.to - d.from, h = d.h, thick = d.axis === 'x' && d.at === -HALF_D ? 0.3 : 0.12;
  const box = (m: THREE.Material, bw: number, bh: number, bd: number, x: number, y: number, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh;
  };
  const trim = material === 'metal' || material === 'glass' || material === 'frosted' ? mat('#9aa1a8', { metal: 0.7, rough: 0.4 }) : material === 'oak' ? mat('#33200f') : mat('#6e4527');
  // The frame: two posts and a lintel, a little deeper than the wall.
  for (const side of [-1, 1]) box(trim, 0.07, h, thick + 0.02, side * (w / 2 + 0.035), h / 2, 0);
  box(trim, w + 0.14, 0.08, thick + 0.02, 0, h + 0.04, 0);
  if (material !== 'frame') {
    const lw = w - 0.02, lh = h - 0.05, z = thick / 2 + 0.04, x = w / 2 + lw / 2 + 0.05, y = lh / 2 + 0.03;
    const leaf = new THREE.Group(); leaf.position.set(x, y, z); g.add(leaf);
    const part = (m: THREE.Material, bw: number, bh: number, bd: number, px: number, py: number, pz: number) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); mesh.position.set(px, py, pz); mesh.castShadow = true; leaf.add(mesh); };
    const handle = mat('#e0b25a', { metal: 0.9, rough: 0.3 }), steel = mat('#d7dbe0', { metal: 0.95, rough: 0.25 });
    if (material === 'wood' || material === 'oak') {
      const base = material === 'wood' ? mat('#9a6a3f') : mat('#4a2f1e'), inset = material === 'wood' ? mat('#7c5230') : mat('#3a2316');
      part(base, lw, lh, 0.045, 0, 0, 0);
      for (const f of [-1, 1]) for (const py of [-lh * 0.24, lh * 0.22]) part(inset, lw * 0.68, lh * 0.36, 0.012, 0, py, f * 0.027);
      for (const f of [-1, 1]) part(handle, 0.025, 0.14, 0.03, -lw * 0.38, -lh * 0.02, f * 0.05);
    } else if (material === 'metal') {
      part(mat('#8a9096', { metal: 0.8, rough: 0.35 }), lw, lh, 0.04, 0, 0, 0);
      for (let i = 0; i < 4; i++) part(mat('#6d737a', { metal: 0.7, rough: 0.45 }), lw * 0.9, 0.05, 0.012, 0, -lh * 0.36 + i * lh * 0.24, 0.026);
      for (const f of [-1, 1]) part(steel, 0.03, 0.5, 0.03, -lw * 0.38, 0, f * 0.07);
    } else {
      const aluminium = mat('#aab0b6', { metal: 0.7, rough: 0.35 }), pane = material === 'glass' ? mat('#a9dff0', { alpha: 0.3, rough: 0.05 }) : mat('#e6f3f6', { alpha: 0.78, rough: 0.9 });
      part(pane, lw - 0.1, lh - 0.1, 0.012, 0, 0, 0);
      for (const s of [-1, 1]) part(aluminium, 0.06, lh, 0.04, s * (lw / 2 - 0.03), 0, 0);
      for (const s of [-1, 1]) part(aluminium, lw, 0.06, 0.04, 0, s * (lh / 2 - 0.03), 0);
      for (const f of [-1, 1]) part(steel, 0.025, 0.55, 0.03, -lw * 0.36, 0, f * 0.05);
    }
    // The rail the leaf hangs on.
    box(mat('#2b2b2f', { metal: 0.6, rough: 0.5 }), w + lw + 0.2, 0.05, 0.05, lw / 2, h + 0.1, z);
  }
  return g;
}

/** All doors of the hall, put in their doorways. Doorways that stay open get nothing. */
export function buildDoors(doors: Record<string, DoorMaterial>): THREE.Group {
  const root = new THREE.Group(); root.name = 'doors';
  for (const d of DOORWAYS) {
    const m = doors[d.id];
    if (!m || m === 'open') continue;
    const door = buildDoor(d, m), c = (d.from + d.to) / 2;
    if (d.axis === 'x') door.position.set(c, 0, d.at); else { door.position.set(d.at, 0, c); door.rotation.y = -Math.PI / 2; }
    root.add(door);
  }
  return root;
}
