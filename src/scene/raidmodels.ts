import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

/** Low-poly models by Polyfork (https://polyfork.dev), CC BY 4.0; see CREDITS.md. They load when a raid begins, never with the first screen. */
export const RAID_MODELS = {
  pistol: 'pistol-42de05', shotgun: 'scattergun-66b775', ammo: 'ammo-magazine-c837df', medkit: 'first-aid-bag-8a7f09', bomb: 'smoke-bomb-d0322b',
  crawler: 'stone-centipede-base', spitter: 'desert-scorpion-base', boss: 'flesh-eater-base',
} as const;
export type RaidModel = keyof typeof RAID_MODELS;

const loader = new GLTFLoader(), cache = new Map<RaidModel, Promise<THREE.Group | null>>();
/** A model's scene, loaded once (null when the file is missing: the caller keeps its plain shape). */
function load(name: RaidModel): Promise<THREE.Group | null> {
  let p = cache.get(name);
  if (!p) { p = loader.loadAsync(`/raid-models/${RAID_MODELS[name]}.glb`).then((g) => g.scene, () => null); cache.set(name, p); }
  return p;
}
/** A copy of the model, its longest side set to `size` metres, its feet on y = 0 and its middle on x = z = 0. Its materials are its own, so a hit can flash one. */
export async function model(name: RaidModel, size: number, by: 'long' | 'high' = 'long'): Promise<{ root: THREE.Group; mats: THREE.MeshStandardMaterial[] } | null> {
  const src = await load(name);
  if (!src) return null;
  const root = clone(src) as THREE.Group, box = new THREE.Box3().setFromObject(root), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = size / (by === 'high' ? s.y : Math.max(s.x, s.y, s.z));
  const inner = new THREE.Group(); inner.add(root); root.position.set(-c.x, -box.min.y, -c.z); inner.scale.setScalar(k);
  const wrap = new THREE.Group(); wrap.add(inner);
  const mats: THREE.MeshStandardMaterial[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const own = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => { const y = x.clone(); if (y instanceof THREE.MeshStandardMaterial) { y.userData.k = y.emissiveIntensity; mats.push(y); } return y; });
    m.material = Array.isArray(m.material) ? own : own[0];
  });
  return { root: wrap, mats };
}
