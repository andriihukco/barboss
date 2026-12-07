import * as THREE from 'three';

/**
 * The bar's BB on the chest of a uniform T-shirt. The body mesh carries colours per vertex only, so the print is a small textured
 * card of its own, skinned to the upper spine so it leans, sits and breathes with the chest.
 */
let material: THREE.MeshLambertMaterial | null | undefined;
/** The bar's own BB, the cursive neon mark of the logo (public/logo-bb.webp), printed in gold. */
function printMaterial(): THREE.MeshLambertMaterial | null {
  if (material !== undefined) return material;
  if (typeof document === 'undefined') return (material = null); // tests: no images, no print
  const tex = new THREE.TextureLoader().load('/logo-bb.webp'); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return (material = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, emissive: new THREE.Color('#b07a10'), emissiveMap: tex }));
}

/**
 * The print, in the body's rest pose. `pos` holds the body's vertices (the first `n` of them), so the card is laid just in front of
 * the chest whatever the outfit's shape; `spine` is the index of the bone it follows.
 */
export function chestPrint(pos: Float32Array, n: number, spine: number, head: number): THREE.SkinnedMesh | null {
  const mat = printMaterial();
  if (!mat) return null;
  // The front of the chest: the farthest point forward near the middle, a hand's width below the head's joint (`head`, its height).
  const y = head - 0.3; let front = 0;
  for (let i = 0; i < n; i++) if (Math.abs(pos[i * 3]) < 0.05 && Math.abs(pos[i * 3 + 1] - y) < 0.04) front = Math.max(front, pos[i * 3 + 2]);
  if (!front) return null;
  const w = 0.22, h = w * (334 / 500), z = front + 0.006;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-w / 2, y - h / 2, z, w / 2, y - h / 2, z, w / 2, y + h / 2, z, -w / 2, y + h / 2, z]), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array([spine, 0, 0, 0, spine, 0, 0, 0, spine, 0, 0, 0, spine, 0, 0, 0]), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0]), 4, true));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.SkinnedMesh(g, mat); m.frustumCulled = false; m.renderOrder = 1;
  return m;
}
