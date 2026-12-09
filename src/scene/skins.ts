import * as THREE from 'three';

/** The three upgraded designs of smoking things (game/upgrades DESIGNS): malachite with copper, night sky with silver stars, gold with a ruby. */
export interface Skin { body: string; trim: string; mark: string; /** The device's light. */ light: string; /** The lighter's flame. */ flame: string; /** The metal's own shine. */ shine: string }
const SKINS: Skin[] = [
  { body: '#1f7a5a', trim: '#c8935a', mark: '#7fe0b8', light: '#5ff2b0', flame: '#ffb23f', shine: '#06241a' },
  { body: '#1c2352', trim: '#c9d2e6', mark: '#f4f6ff', light: '#b58cff', flame: '#8fb4ff', shine: '#0b0f2c' },
  { body: '#e0a93b', trim: '#fff0b8', mark: '#c8102e', light: '#ff5c7a', flame: '#5ff2ff', shine: '#4a3200' },
];
/** Undefined for the plain thing. */
export const skinOf = (level: number): Skin | undefined => SKINS[level - 1];

/** Never a basic material: in the smoker's own hand every basic material of a device is taken for its light (hand.ts). */
const cloth = new Map<string, THREE.MeshLambertMaterial>();
export function paint(color: string, shine = '#000000'): THREE.MeshLambertMaterial {
  const key = color + shine;
  let m = cloth.get(key);
  if (!m) { m = new THREE.MeshLambertMaterial({ color, emissive: shine }); m.userData.shared = true; cloth.set(key, m); }
  return m;
}
const shared = <T extends THREE.BufferGeometry>(g: T): T => { g.userData.shared = true; return g; };
let parts: { GEM: THREE.BufferGeometry; LINE: THREE.BufferGeometry } | undefined;
const shapes = () => (parts ??= { GEM: shared(new THREE.OctahedronGeometry(1)), LINE: shared(new THREE.BoxGeometry(1, 1, 1)) });

/**
 * The mark of a level, flat in the xy plane and facing +z, `s` its half height: copper veins, stars, or a ruby between two gold lines.
 * Each differs in shape as well as colour.
 */
export function ornament(level: number, s: number): THREE.Group {
  const g = new THREE.Group(), k = skinOf(level);
  if (!k) return g;
  const { GEM, LINE } = shapes();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, sx: number, sy: number, turn = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x * s, y * s, 0); o.scale.set(sx * s, sy * s, s * 0.12); o.rotation.z = turn; g.add(o); };
  if (level === 1) for (const [y, len, turn] of [[0.55, 0.9, 0.7], [0, 1.2, 0.55], [-0.6, 0.8, 0.8]] as const) add(LINE, paint(k.mark), 0, y, len, 0.14, turn);
  else if (level === 2) for (const [x, y, r] of [[-0.3, 0.65, 0.2], [0.35, 0.3, 0.14], [-0.05, -0.1, 0.26], [0.32, -0.55, 0.16], [-0.35, -0.7, 0.12]] as const) add(GEM, paint(k.mark, '#555a70'), x, y, r, r);
  else { add(GEM, paint(k.mark, '#4a0010'), 0, 0, 0.42, 0.55); for (const y of [-0.85, 0.85]) add(LINE, paint(k.trim, k.shine), 0, y, 1.1, 0.16); }
  return g;
}
