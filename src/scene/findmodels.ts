import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { FindKind } from '../game/maze';

/** One part of a find: a shape, its colour, moved into place. Every part becomes one coloured piece of a single merged mesh. */
const part = (g: THREE.BufferGeometry, color: string, at: [number, number, number] = [0, 0, 0], rot: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1]): THREE.BufferGeometry => {
  g.deleteAttribute('uv');
  const flat = g.index ? g.toNonIndexed() : g, c = new THREE.Color(color), n = flat.getAttribute('position').count, cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(cols, i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  flat.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
  return flat;
};
const ball = (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d);
const stick = (r: number, h: number, seg = 6) => new THREE.CylinderGeometry(r, r, h, seg);

function starShape(outer: number, inner: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const r = k % 2 ? inner : outer, a = (k / 10) * Math.PI * 2 + Math.PI / 2; if (k) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  return s;
}

/** The find as it lies in the maze: small, low-poly, its own colours (no textures), centred on its middle. */
export function findModel(kind: FindKind): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  if (kind === 'star-cherry') {
    // Two cherries on one stem, a leaf, and a small star on each (they are star cherries).
    for (const s of [-1, 1]) {
      parts.push(part(ball(0.075, 2), '#d2143a', [s * 0.065, -0.07, 0]), part(ball(0.022, 0), '#ff8fa6', [s * 0.065 - 0.025, -0.045, 0.06]));
      parts.push(part(stick(0.008, 0.16), '#4f7a24', [s * 0.035, 0.02, 0], [0, 0, s * 0.42]));
    }
    parts.push(part(ball(0.06, 1), '#5fae3a', [0.06, 0.1, 0], [0, 0, -0.6], [1.3, 0.35, 0.7]));
  } else if (kind === 'silver-mint') {
    parts.push(part(stick(0.009, 0.3), '#6f9e7c', [0, 0, 0]));
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      const y = -0.08 + k * 0.09, size = 0.07 - k * 0.012;
      parts.push(part(ball(size, 1), k % 2 ? '#c9f5e2' : '#9fe3c4', [s * size * 0.9, y, 0], [0, k * 0.8, s * 0.5], [1, 0.3, 0.62]));
    }
    parts.push(part(ball(0.035, 1), '#e3fff3', [0, 0.16, 0], [0, 0, 0], [0.8, 1.1, 0.5]));
  } else if (kind === 'night-lime') {
    // A slice of lime standing on its edge: peel, flesh, eight wedges.
    parts.push(part(stick(0.14, 0.035, 20), '#2f8d2b', [0, 0, 0], [Math.PI / 2, 0, 0]));
    for (const s of [-1, 1]) {
      parts.push(part(stick(0.122, 0.004, 20), '#eaf7c9', [0, 0, s * 0.018], [Math.PI / 2, 0, 0]));
      parts.push(part(stick(0.112, 0.004, 20), '#a6e35a', [0, 0, s * 0.0205], [Math.PI / 2, 0, 0]));
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; parts.push(part(new THREE.BoxGeometry(0.006, 0.11, 0.004), '#f4ffd8', [Math.sin(a) * 0.056, Math.cos(a) * 0.056, s * 0.0235], [0, 0, -a])); }
    }
  } else if (kind === 'fire-pepper') {
    // A chilli: a curved row of shrinking beads, a green cap and a stalk.
    for (let k = 0; k < 7; k++) { const t = k / 6, a = t * 1.1; parts.push(part(ball(0.06 * (1 - t * 0.75), 1), k > 4 ? '#ff5a1f' : '#e2261b', [Math.sin(a) * 0.12 - 0.02, 0.11 - Math.cos(a) * 0.04 - t * 0.2, 0])); }
    parts.push(part(stick(0.05, 0.03, 8), '#3f8a2a', [-0.02, 0.14, 0]), part(stick(0.012, 0.07), '#3f8a2a', [-0.03, 0.19, 0], [0, 0, 0.4]));
  } else if (kind === 'gold-honey') {
    // A jar of honey: amber glass, a cream label, a cloth over the lid tied with a string.
    parts.push(part(stick(0.085, 0.17, 12), '#f0a316', [0, -0.03, 0]), part(stick(0.087, 0.06, 12), '#fff1c9', [0, -0.03, 0]));
    parts.push(part(stick(0.07, 0.03, 12), '#c4862a', [0, 0.07, 0]), part(new THREE.ConeGeometry(0.11, 0.06, 8), '#d94f4f', [0, 0.1, 0]), part(stick(0.072, 0.012, 12), '#7a4a1e', [0, 0.085, 0]));
  } else if (kind === 'star') {
    // A puffy star: thick, with rounded edges, and a brighter middle.
    parts.push(part(new THREE.ExtrudeGeometry(starShape(0.2, 0.09), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 2, curveSegments: 1 }), '#ffd93d', [0, 0, -0.025]));
    parts.push(part(new THREE.ExtrudeGeometry(starShape(0.08, 0.04), { depth: 0.012, bevelEnabled: false }), '#fff6b8', [0, 0, 0.06]));
  } else if (kind === 'chest') {
    // A chest: wood, a round lid, gold bands and a lock.
    parts.push(part(new THREE.BoxGeometry(0.8, 0.36, 0.5), '#8a5428', [0, -0.07, 0]));
    parts.push(part(new THREE.CylinderGeometry(0.25, 0.25, 0.8, 12, 1, false, 0, Math.PI), '#9c6232', [0, 0.11, 0], [0, 0, Math.PI / 2]));
    for (const x of [-0.3, 0.3]) parts.push(part(new THREE.BoxGeometry(0.06, 0.38, 0.52), '#f2c14e', [x, -0.07, 0]), part(new THREE.CylinderGeometry(0.262, 0.262, 0.06, 12, 1, false, 0, Math.PI), '#f2c14e', [x, 0.11, 0], [0, 0, Math.PI / 2]));
    parts.push(part(new THREE.BoxGeometry(0.1, 0.12, 0.03), '#ffd76a', [0, 0.06, 0.26]));
  } else {
    // The cat's stash: a little tied bundle with a fish tail sticking out.
    parts.push(part(ball(0.15, 1), '#c86fd6', [0, -0.03, 0], [0, 0, 0], [1, 0.8, 1]), part(new THREE.ConeGeometry(0.07, 0.1, 6), '#c86fd6', [0, 0.12, 0]));
    parts.push(part(stick(0.05, 0.03, 8), '#ffe08a', [0, 0.08, 0]), part(new THREE.ConeGeometry(0.05, 0.08, 4), '#9fc3d9', [0.13, 0.03, 0], [0, 0, -1.2], [1, 1, 0.3]));
  }
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return g;
}

/** A soft round glow for the floor under a find: white in the middle, clear at the rim (tinted by the material's colour). */
let glowTexture: THREE.CanvasTexture | null = null;
export function glow(): THREE.CanvasTexture {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(0.35, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  glowTexture = new THREE.CanvasTexture(c);
  return glowTexture;
}
