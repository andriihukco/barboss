import * as THREE from 'three';
import type { Pack } from '../models/pack';
import { Builder } from './build';
import { calm } from './emotes';

/** The crane model, measured: 0.95 × 1 m, 2.05 m tall, its glass box from 1.0 to 1.7 m with the front pane at z ≈ 0.43 (front is +z). */
const GLASS_Z = 0.44;
/** The passage with its lights out: the same vertex colours as everywhere, but it takes only 30% of the bar's light. Its own bulb makes up the rest near the crane. */
export const darkMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, color: new THREE.Color().setRGB(0.3, 0.3, 0.3) });
/** Unlit marquee, dead bulbs, dirty glass: nothing on the machine shines any more. */
const DEAD: Record<string, string> = { glass: '#3d4a52', glassSheen: '#69757c', bulb: '#4a463f', marquee: '#5e584b', coinRet: '#5a2a22', bRed: '#5a2a22' };

/** A decal on a transparent canvas, lit by the scene like the machine it is stuck to. */
function decal(draw: (c: CanvasRenderingContext2D, s: number) => void, w: number, h: number, size = 256): THREE.Mesh {
  const el = document.createElement('canvas'); el.width = size; el.height = Math.round((size * h) / w);
  draw(el.getContext('2d')!, size);
  const tex = new THREE.CanvasTexture(el); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, color: darkMaterial.color }));
}

/** A star of cracks from one point of impact, with a few rings joining the rays. */
function cracks(c: CanvasRenderingContext2D, s: number): void {
  const cx = s * 0.42, cy = s * 0.45, rays: [number, number][][] = [];
  c.strokeStyle = 'rgba(225,235,240,0.85)'; c.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + Math.sin(i * 7.3) * 0.25, len = s * (0.3 + ((i * 37) % 10) / 22), pts: [number, number][] = [[cx, cy]];
    for (let k = 1; k <= 4; k++) { const r = (len * k) / 4, j = Math.sin(i * 3.1 + k * 5.7) * 0.18; pts.push([cx + Math.cos(a + j) * r, cy + Math.sin(a + j) * r]); }
    c.lineWidth = 2.2; c.beginPath(); c.moveTo(...pts[0]); for (const p of pts.slice(1)) c.lineTo(...p); c.stroke(); rays.push(pts);
  }
  c.lineWidth = 1.4;
  for (const k of [1, 2]) { c.beginPath(); rays.forEach((r, i) => (i ? c.lineTo(...r[k]) : c.moveTo(...r[k]))); c.closePath(); c.stroke(); }
  c.fillStyle = 'rgba(240,245,248,0.9)'; c.beginPath(); c.arc(cx, cy, 5, 0, Math.PI * 2); c.fill();
}

/** Soot where the coin box burnt out. */
function scorch(c: CanvasRenderingContext2D, s: number): void {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(10,8,8,0.95)'); g.addColorStop(0.55, 'rgba(20,14,12,0.6)'); g.addColorStop(1, 'rgba(20,14,12,0)');
  c.fillStyle = g; c.fillRect(0, 0, s, s);
}

/** A paper note taped on: "НЕ ПРАЦЮЄ". */
function note(c: CanvasRenderingContext2D, s: number): void {
  const h = c.canvas.height;
  c.fillStyle = '#e9e2cf'; c.fillRect(6, 10, s - 12, h - 20);
  c.fillStyle = 'rgba(214,196,140,0.85)'; c.fillRect(s * 0.38, 0, s * 0.24, 22);
  c.fillStyle = '#b3123d'; c.font = `900 ${Math.round(h * 0.36)}px Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('НЕ ПРАЦЮЄ', s / 2, h * 0.56);
}

/**
 * The claw crane nobody plugs in any more: dead marquee, cracked glass, a burnt coin box, a note,
 * and one bare bulb hanging off the top that still catches now and then.
 * The flicker changes at most about three times a second and fades rather than flashes; with reduced motion the bulb glows steadily.
 */
export class BrokenCrane {
  readonly root = new THREE.Group();
  private bulb = new THREE.MeshBasicMaterial({ color: '#fff0b8' });
  private light = new THREE.PointLight('#ffd8a0', 0, 3.5, 1.6);
  private level = 0; private target = 1; private wait = 0; private stutter = 0;
  private readonly still = calm();

  constructor(pack: Pack, x: number, z: number, yaw: number) {
    const b = new Builder(pack, darkMaterial);
    b.model('claw-crane', 0, 0, 0, 0, DEAD);
    // The marquee came loose: its bulb hangs over the front on its wire.
    b.box('#26262c', 0.08, 0.06, 0.08, 0.22, 2.03, 0.22);
    b.rod('#1c1c20', [0.22, 2.0, 0.22], [0.27, 1.9, 0.46], 0.008);
    b.box('#8a8e94', 0.04, 0.05, 0.04, 0.27, 1.875, 0.47);
    // A dent in the pink cabinet side, and a panel that sprang open at the corner.
    b.box('#7a1f45', 0.02, 0.22, 0.3, 0.48, 0.62, 0.05);
    b.add(new THREE.BoxGeometry(0.02, 0.32, 0.26).translate(0, 0, -0.13).rotateY(-0.35).translate(-0.48, 0.45, 0.48), '#3a3244');
    b.build(this.root);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), this.bulb); bulb.position.set(0.27, 1.83, 0.47);
    this.light.position.set(0.27, 1.8, 0.6);
    const glass = decal(cracks, 0.6, 0.55); glass.position.set(-0.05, 1.38, GLASS_Z);
    const soot = decal(scorch, 0.34, 0.34, 128); soot.position.set(0.18, 0.62, 0.525);
    const paper = decal(note, 0.3, 0.12); paper.position.set(-0.18, 1.12, GLASS_Z + 0.004); paper.rotation.z = 0.08;
    this.root.add(bulb, this.light, glass, soot, paper);
    this.root.position.set(x, 0, z); this.root.rotation.y = yaw;
    this.set(this.still ? 0.6 : 1);
  }

  private set(k: number): void {
    this.light.intensity = 10 * k;
    this.bulb.color.setRGB(0.25 + 0.75 * k, 0.2 + 0.74 * k, 0.12 + 0.6 * k);
  }

  update(dt: number): void {
    if (this.still) return;
    if ((this.wait -= dt) <= 0) {
      if (this.stutter > 0) { this.stutter--; this.target = this.target > 0.5 ? 0.08 + Math.random() * 0.15 : 0.65 + Math.random() * 0.3; this.wait = 0.34 + Math.random() * 0.3; }
      else if (Math.random() < 0.3) { this.target = 0; this.wait = 1 + Math.random() * 1.5; this.stutter = 2; }
      else { this.target = 0.85 + Math.random() * 0.15; this.wait = 1.5 + Math.random() * 3; this.stutter = 2 + Math.floor(Math.random() * 4); }
    }
    this.level += (this.target - this.level) * Math.min(1, dt * 10);
    this.set(this.level);
  }
}
