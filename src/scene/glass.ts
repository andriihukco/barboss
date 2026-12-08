import * as THREE from 'three';
import type { Cocktail } from '../game/content';

/** A glass in the hand is a little larger than life: it reads across the hall. */
export const GLASS_SCALE = 1.2;
const glass = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 });
/** One material for every glass: whoever disposes a glass must leave it alone. */
glass.userData.shared = true;
/** Radius at the rim, height and centre height of each glass shape, in metres. */
export function glassSize(c: Pick<Cocktail, 'glass'>): { r: number; h: number; y: number; low: number } {
  const [r, h, y] = c.glass === 'coupe' ? [0.05, 0.05, 0.09] : c.glass === 'highball' ? [0.033, 0.14, 0.07] : [0.042, 0.085, 0.043];
  return { r, h, y, low: c.glass === 'coupe' ? 0.35 : 0.88 };
}
/** Where a hand holds a glass, in metres up from its foot, and the glass's outer radius there. */
export function gripAt(c: Pick<Cocktail, 'glass'>): { at: number; wall: number } {
  const { r, h, y, low } = glassSize(c), at = c.glass === 'coupe' ? y - h * 0.15 : y;
  return { at, wall: r * (low + (1 - low) * (0.5 + (at - y) / h)) };
}
/** Glasses and grips are built once per shape and colour; every glass in a hand is a clone that shares their geometry and materials (so nothing is left on the GPU when a hand lets go). */
const made = new Map<string, THREE.Group>();
const cached = (key: string, build: () => THREE.Group): THREE.Group => {
  let t = made.get(key);
  if (!t) {
    made.set(key, (t = build()));
    // Whoever lets go of a glass must leave what it shares alone.
    t.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.userData.shared = true; (m.material as THREE.Material).userData.shared = true; } });
  }
  return t.clone(true);
};
/** Simple glass in the same blocky style as everything else. The drink inside is named 'liquid' so `setLevel` can lower it. */
export const glassMesh = (c: Pick<Cocktail, 'color' | 'glass'>): THREE.Group => cached(`${c.glass}|${c.color}`, () => buildGlass(c));
function buildGlass(c: Pick<Cocktail, 'color' | 'glass'>): THREE.Group {
  const g = new THREE.Group(), { r, h, y, low } = glassSize(c);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * low, h, 8, 1, true), glass), drink = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * low * 0.88, h * 0.75, 8), new THREE.MeshLambertMaterial({ color: c.color }));
  body.position.y = y; drink.position.y = y - h * 0.08; drink.name = 'liquid'; drink.userData.full = { y: y - h * 0.08, h: h * 0.75 }; g.add(body, drink);
  if (c.glass === 'coupe') { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.03, 0.065, 8), glass); s.position.y = 0.032; g.add(s); }
  return g;
}
/** How much drink is left, 0 to 1: the liquid sinks from the top, its bottom stays put. */
export function setLevel(g: THREE.Object3D, k: number): void {
  const m = g.getObjectByName('liquid'), f = m?.userData.full as { y: number; h: number } | undefined;
  if (!m || !f) return;
  m.visible = k > 0.02; m.scale.y = Math.max(0.02, k); m.position.y = f.y - (f.h * (1 - m.scale.y)) / 2;
}

/**
 * Fingers round a glass, for a rig without finger bones: four curled fingers as arcs round the glass and a thumb on the other side, with a palm block.
 * `palm` is the angle round the glass where the palm rests (0 = +x; positive turns towards -z). Fingers wrap the far way, the thumb the near way.
 */
export const gripMesh = (c: Pick<Cocktail, 'glass'>, skin: string, palm: number, wrap: 1 | -1 = 1): THREE.Group => cached(`grip|${c.glass}|${skin}|${palm}|${wrap}`, () => buildGrip(c, skin, palm, wrap));
function buildGrip(c: Pick<Cocktail, 'glass'>, skin: string, palm: number, wrap: 1 | -1): THREE.Group {
  const g = new THREE.Group(), { r, h, y, low } = glassSize(c), mat = new THREE.MeshLambertMaterial({ color: skin, flatShading: true });
  // A coupe is held by its bowl's lower half; the others round the middle.
  const at = c.glass === 'coupe' ? y - h * 0.15 : y, rr = (k: number) => r * (low + (1 - low) * (0.5 + k / h)) + 0.008;
  const arc = (rad: number, tube: number, len: number, from: number, yy: number) => {
    const geo = new THREE.TorusGeometry(rad, tube, 4, 6, len).rotateX(-Math.PI / 2).rotateY(from);
    const m = new THREE.Mesh(geo, mat); m.position.y = yy; return m;
  };
  const step = Math.min(0.017, h / 5);
  [2.3, 2.15, 1.95, 1.6].forEach((len, i) => { const yy = at + step * (1.5 - i); g.add(arc(rr(yy - y), 0.0085 - i * 0.0007, len, wrap > 0 ? palm + 0.15 : palm - 0.15 - len, yy)); });
  // The thumb comes round the near side, a little higher than the index finger.
  g.add(arc(rr(at + step * 2 - y), 0.0095, 1.25, wrap > 0 ? palm - 1.4 : palm + 0.15, at + step * 2));
  const palmBlock = new THREE.Mesh(new THREE.BoxGeometry(0.024, step * 4 + 0.03, 0.07), mat);
  const d = rr(0) + 0.012; palmBlock.position.set(Math.cos(palm) * d, at, -Math.sin(palm) * d); palmBlock.rotation.y = palm; g.add(palmBlock);
  return g;
}
