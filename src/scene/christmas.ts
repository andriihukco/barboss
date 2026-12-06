import * as THREE from 'three';
import type { Builder } from './build';

const LIGHTS = ['#ff4d4d', '#ffd54a', '#4dd2ff', '#6dff7a', '#ff7ad9'];
const SNOW = '#f4f8fb';

/** A fir in tiers with snow on the branches, glowing baubles, a star on top and presents at its foot. `h` is its height in metres. */
export function christmasTree(b: Builder, x: number, z: number, h = 2.4): void {
  const k = h / 2.4;
  b.cyl('#6b4a2b', 0.07 * k, 0.09 * k, 0.4 * k, x, 0.2 * k, z, 8);
  for (let i = 0; i < 4; i++) {
    const base = (0.3 + i * 0.5) * k, ch = 0.85 * k, r = (0.68 - i * 0.14) * k;
    b.add(new THREE.ConeGeometry(r, ch, 9).translate(x, base + ch / 2, z), i % 2 ? '#1f6b3a' : '#2a7d45');
    b.add(new THREE.ConeGeometry(r * 0.7, ch * 0.42, 9).translate(x, base + ch * 0.8, z), SNOW);
  }
  for (let n = 0; n < 16; n++) {
    const t = n / 16, a = n * 2.4, rr = (0.58 * (1 - t) + 0.05) * k;
    b.add(new THREE.IcosahedronGeometry(0.055 * k, 0).translate(x + Math.cos(a) * rr, (0.45 + t * 1.55) * k, z + Math.sin(a) * rr), LIGHTS[n % LIGHTS.length], true);
  }
  b.add(new THREE.OctahedronGeometry(0.14 * k, 0).translate(x, h + 0.06 * k, z), '#ffd54a', true);
  const gifts: [number, number, number, string][] = [[0.5, 0.28, 0.3, '#c0392b'], [-0.45, 0.4, 0.24, '#2e6fb5'], [0.15, -0.55, 0.26, '#d4a017']];
  for (const [dx, dz, s, c] of gifts) { b.box(c, s * k, s * k, s * k, x + dx * k, (s * k) / 2, z + dz * k); b.box('#f4f0e6', 0.05 * k, s * k + 0.01, s * k + 0.01, x + dx * k, (s * k) / 2, z + dz * k); }
}

/** A snowman: three balls, a carrot, a hat and a scarf. */
export function snowman(b: Builder, x: number, z: number): void {
  for (const [r, y] of [[0.38, 0.34], [0.28, 0.86], [0.2, 1.28]] as const) b.add(new THREE.SphereGeometry(r, 10, 8).translate(x, y, z), SNOW);
  b.add(new THREE.ConeGeometry(0.04, 0.22, 6).rotateX(Math.PI / 2).translate(x, 1.28, z + 0.26), '#e8761c');
  for (const dx of [-0.07, 0.07]) b.box('#222', 0.035, 0.035, 0.03, x + dx, 1.35, z + 0.19);
  b.cyl('#2a2a2e', 0.2, 0.2, 0.04, x, 1.47, z, 10); b.cyl('#2a2a2e', 0.13, 0.13, 0.2, x, 1.58, z, 10);
  b.box('#b3202a', 0.46, 0.08, 0.46, x, 1.1, z);
}

/** A garland: coloured lights in loops between two points, with a little green between them. */
export function lightString(b: Builder, a: THREE.Vector3Tuple, e: THREE.Vector3Tuple, swag = 3.5, sag = 0.2, step = 0.35): void {
  const len = Math.hypot(e[0] - a[0], e[2] - a[2]), swags = Math.max(1, Math.round(len / swag));
  let n = 0;
  for (let s = 0; s < swags; s++) for (let u = step / 2 / (len / swags); u < 1; u += step / (len / swags)) {
    const t = (s + u) / swags, hang = sag * 4 * u * (1 - u), x = a[0] + (e[0] - a[0]) * t, z = a[2] + (e[2] - a[2]) * t, y = a[1] - hang;
    b.box('#2f7a3f', 0.1, 0.05, 0.1, x, y + 0.03, z);
    b.box(LIGHTS[n++ % LIGHTS.length], 0.07, 0.07, 0.07, x, y - 0.03, z, true);
  }
}

/** A snow drift: a low, flattened mound. */
export function drift(b: Builder, x: number, z: number, rx: number, h: number, rz: number, color = SNOW): void {
  b.add(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(rx, h, rz).translate(x, 0, z), color);
}

/** A box on the ground, `[x0, x1, z0, z1]`, that drifts keep out of. */
export type Clear = readonly [number, number, number, number];
/** Drifts along the kerbs and in the corners of the park, in sizes that repeat without looking the same. Nothing here is on a path people walk, and nothing grows inside `clear` (where the hero stands while being dressed). */
export function drifts(b: Builder, kerbs: number[], from: number, to: number, parkCorners: [number, number][], clear?: Clear): void {
  let n = 0;
  for (const z of kerbs) for (let x = from; x < to; x += 2.1) {
    const k = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, bank = n++ % 5 === 0;
    if (k < 0.18) continue;
    const cx = x + k * 1.2, rx = 0.55 + k * 0.9, rz = 0.2 + k * 0.15;
    if (clear && cx + rx > clear[0] && cx - rx < clear[1] && z + rz > clear[2] && z - rz < clear[3]) continue;
    drift(b, cx, z, rx, 0.16 + k * 0.2, rz, bank ? '#e6ecf1' : SNOW);
  }
  for (const [x, z] of parkCorners) { drift(b, x, z, 1.5, 0.75, 1.0); drift(b, x + 0.9, z - 0.5, 0.9, 0.5, 0.7, '#e6ecf1'); drift(b, x - 0.7, z + 0.2, 0.7, 0.38, 0.55); }
}

/** A wreath with a bow, hung flat on a wall that faces +z. */
export function wreath(b: Builder, x: number, y: number, z: number): void {
  b.add(new THREE.TorusGeometry(0.3, 0.07, 6, 16).translate(x, y, z), '#2a7d45');
  b.box('#c0392b', 0.2, 0.11, 0.05, x, y - 0.3, z + 0.04); b.box('#c0392b', 0.07, 0.2, 0.05, x, y - 0.36, z + 0.04);
  for (let n = 0; n < 6; n++) { const a = n * 1.05; b.add(new THREE.IcosahedronGeometry(0.035, 0).translate(x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, z + 0.05), LIGHTS[n % LIGHTS.length], true); }
}

const SPAN = 30, TOP = 13;
/** A soft round dot, so flakes are not squares. */
function dot(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d')!, r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,0.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
/** Snow falling around the camera. Flakes that would land inside the bar (behind its street wall) are dropped, so it never snows indoors. */
export class Snowfall {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private seed: Float32Array;
  private t = 0;

  constructor(count = 1600) {
    this.pos = new Float32Array(count * 3); this.seed = new Float32Array(count);
    for (let i = 0; i < count; i++) { this.seed[i] = Math.random() * 6.28; this.pos[i * 3] = (Math.random() - 0.5) * SPAN; this.pos[i * 3 + 1] = Math.random() * TOP; this.pos[i * 3 + 2] = 8 + (Math.random() - 0.5) * SPAN; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: '#eef4ff', size: 0.16, map: dot(), transparent: true, opacity: 0.95, depthWrite: false }));
    this.points.frustumCulled = false;
  }

  update(dt: number, cam: THREE.Vector3): void {
    this.t += dt;
    const p = this.pos, n = this.seed.length, cx = cam.x, cz = Math.max(cam.z, 6);
    for (let i = 0; i < n; i++) {
      const j = i * 3, s = this.seed[i];
      p[j + 1] -= (0.9 + (s % 1) * 0.9) * dt; p[j] += Math.sin(this.t * 0.7 + s) * 0.35 * dt; p[j + 2] += Math.cos(this.t * 0.5 + s) * 0.2 * dt;
      if (p[j] < cx - SPAN / 2) p[j] += SPAN; else if (p[j] > cx + SPAN / 2) p[j] -= SPAN;
      if (p[j + 2] < cz - SPAN / 2) p[j + 2] += SPAN; else if (p[j + 2] > cz + SPAN / 2) p[j + 2] -= SPAN;
      if (p[j + 1] < 0) { p[j + 1] = TOP * (0.7 + Math.random() * 0.3); p[j] = cx + (Math.random() - 0.5) * SPAN; p[j + 2] = cz + (Math.random() - 0.5) * SPAN; }
      if (p[j + 2] < 5.2) p[j + 1] = -1; // inside the building: gone until it is placed again
    }
    this.points.geometry.getAttribute('position').needsUpdate = true;
  }
}
