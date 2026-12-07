import * as THREE from 'three';
import { randomAppearance, seededRandom } from '../models/look';
import type { Pack } from '../models/pack';
import { BUS_RIDE_MS } from '../game/bus';
import { reach, type Side } from '../models/reach';
import { Sim } from './Sim';

/**
 * Inside the bus during a ride: a small scene of its own, drawn instead of the street. The player sits on the bench by the doors and looks
 * across the aisle at the other passengers and the windows behind them, where the street goes by blurred with speed.
 * Nothing outside is drawn while it runs, so a ride costs less than a walk down the street.
 */

/** Seconds a ride lasts by the timetable: speeding up, the run, slowing down for the stop. Before it the bus stands with its doors open. */
export const RIDE_SECONDS = BUS_RIDE_MS / 1000;
/** The cabin: x runs from the back of the bus to its front, z across it, the player's bench at +z. */
const LEN = 9, WIDE = 2.4, HIGH = 2.25;
/** Windows on the far side: where each starts and ends along the bus. */
const WINDOWS: [number, number][] = [[-3.9, -2.3], [-2, -0.4], [-0.1, 1.5], [1.8, 3.4]];
const WIN_LOW = 0.95, WIN_HIGH = 1.95;
/** The benches: the cushion's top, and how far its middle stands from the wall. */
const SEAT_H = 0.46, BENCH_Z = 0.32;
/** The yellow poles down the middle of the aisle, and the ones people stand at. */
/** Where a seated passenger's hands rest, across the bus from the middle of the body (facing +z, the right hand is towards -x). */
const HANDS: [Side, number][] = [['Right', -0.16], ['Left', 0.16]];
const hand = new THREE.Vector3();
const POLES = [-3.1, -0.9, 1.6, 3.6], POLE_Z = 0.15, STAND_AT = [3.6, -3.1];
/** Metres of street in one turn of the window picture: the same for both layers, so parallax comes from their speeds. */
const STRIP = 24;

const mat = (color: string) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };

/** How fast the bus goes at `k` (0 to 1 of the ride; below 0 it still stands at the stop), in metres a second: it pulls away, runs, and slows into the stop. */
export function speedAt(k: number): number {
  const top = 11, t = k * RIDE_SECONDS, up = 4, down = 4;
  if (t <= 0) return 0;
  if (t < up) return top * (t / up) ** 1.5;
  if (t > RIDE_SECONDS - down) return top * Math.max(0, (RIDE_SECONDS - t) / down) ** 1.2;
  return top;
}

/**
 * The street seen from a moving bus, drawn small and stretched: a low-resolution picture scaled up is already soft, and a few shifted
 * copies smear it sideways the way speed does. `near` is the layer close to the glass: posts and trees only, on a clear background.
 */
function streetStrip(near: boolean, seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'), w = near ? 192 : 256, h = 48; c.width = w; c.height = h;
  const g = c.getContext('2d'), rnd = seededRandom(seed);
  const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  if (!g) return tex; // no canvas (tests): a plain texture is enough
  const paint = (ctx: CanvasRenderingContext2D) => {
    if (!near) {
      const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#5d7896'); sky.addColorStop(0.55, '#c9a97f'); sky.addColorStop(1, '#6d6a66');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      // Houses of the far side of the street, each with a few lit windows.
      for (let x = 0; x < w;) {
        const bw = 14 + rnd() * 26, bh = 14 + rnd() * 22, col = ['#7d5a4f', '#9a8a74', '#5e6b73', '#a26f4f', '#6f6a5c'][Math.floor(rnd() * 5)];
        ctx.fillStyle = col; ctx.fillRect(x, h - 12 - bh, bw, bh);
        ctx.fillStyle = '#f2d38a';
        for (let wy = h - 10 - bh; wy < h - 16; wy += 6) for (let wx = x + 3; wx < x + bw - 4; wx += 6) if (rnd() < 0.45) ctx.fillRect(wx, wy, 2.5, 2.5);
        x += bw + rnd() * 6;
      }
      ctx.fillStyle = '#3f4246'; ctx.fillRect(0, h - 12, w, 12); // the pavement and the road
      ctx.fillStyle = '#8b8e90'; ctx.fillRect(0, h - 12, w, 2);
    } else {
      ctx.clearRect(0, 0, w, h);
      for (let x = 6; x < w; x += 22 + rnd() * 30) {
        if (rnd() < 0.5) { ctx.fillStyle = '#2b2f33'; ctx.fillRect(x, 4, 2, h - 4); ctx.fillStyle = '#ffe6a6'; ctx.fillRect(x - 3, 3, 8, 2); } // a lamp post
        else { ctx.fillStyle = '#4b3a2c'; ctx.fillRect(x + 4, h - 16, 3, 16); ctx.fillStyle = rnd() < 0.5 ? '#3d6b45' : '#55804c'; ctx.beginPath(); ctx.moveTo(x - 4, h - 12); ctx.lineTo(x + 5.5, h - 40 - rnd() * 6); ctx.lineTo(x + 15, h - 12); ctx.fill(); } // a low-poly tree
      }
    }
  };
  // Draw once sharp, then lay shifted see-through copies over it: a motion smear without any filter support.
  const sharp = document.createElement('canvas'); sharp.width = w; sharp.height = h; const s = sharp.getContext('2d');
  if (!s) return tex;
  paint(s);
  g.clearRect(0, 0, w, h);
  const copies = near ? 7 : 4;
  for (let i = 0; i < copies; i++) { g.globalAlpha = near ? 0.32 : 1 / (i + 1); for (const shift of [-w, 0]) g.drawImage(sharp, shift + i * (near ? 2.2 : 1.2), 0); }
  g.globalAlpha = 1;
  tex.needsUpdate = true;
  return tex;
}

/** A pane along the far wall whose picture continues from its neighbours: its u runs with its place along the bus. */
function pane(x0: number, x1: number, tex: THREE.Texture, z: number, transparent: boolean): THREE.Mesh {
  const g = new THREE.PlaneGeometry(x1 - x0, WIN_HIGH - WIN_LOW), uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, ((uv.getX(i) ? x1 : x0) + LEN / 2) / STRIP);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent, depthWrite: !transparent, fog: false, toneMapped: false }));
  m.position.set((x0 + x1) / 2, (WIN_LOW + WIN_HIGH) / 2, z);
  return m;
}

export class BusCabin {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(70, 1, 0.05, 40);
  private far: THREE.CanvasTexture;
  private near: THREE.CanvasTexture;
  private people: Sim[] = [];
  /** Who stands this ride, and the pole each holds. */
  private standing: { sim: Sim; hand: THREE.Vector3 }[] = [];
  private rider = 0;
  private t = 0;
  private gone = 0;
  /** The player asked for less motion: the cabin barely sways. */
  private calm = false;
  private lastV = 0;
  private lean = 0;

  constructor(private pack: Pack) {
    this.scene.background = new THREE.Color('#1d1f24');
    this.scene.add(new THREE.HemisphereLight('#fff4e0', '#4a4038', 1.6), new THREE.AmbientLight('#ffffff', 0.35));
    const lamp = new THREE.PointLight('#ffe9c4', 9, 9, 1.6); lamp.position.set(0, HIGH - 0.2, 0); this.scene.add(lamp);
    const wall = mat('#d8d2c4'), floor = mat('#3b4048'), trim = mat('#2b2e33'), seat = mat('#b4462f'), pole = mat('#e2b13a'), glow = new THREE.MeshBasicMaterial({ color: '#fff3d6' });
    const zFar = -WIDE / 2;
    this.scene.add(box(floor, LEN, 0.08, WIDE, 0, -0.04, 0), box(wall, LEN, 0.06, WIDE, 0, HIGH, 0));
    // The far wall: solid below and above the windows, pillars between them.
    this.scene.add(box(wall, LEN, WIN_LOW, 0.08, 0, WIN_LOW / 2, zFar), box(wall, LEN, HIGH - WIN_HIGH, 0.08, 0, (WIN_HIGH + HIGH) / 2, zFar));
    const edges = [-LEN / 2, ...WINDOWS.flat(), LEN / 2];
    for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] - edges[i] > 0.01) this.scene.add(box(wall, edges[i + 1] - edges[i], WIN_HIGH - WIN_LOW, 0.08, (edges[i] + edges[i + 1]) / 2, (WIN_LOW + WIN_HIGH) / 2, zFar));
    // The player's own wall behind them, the back and the front of the cabin.
    this.scene.add(box(wall, LEN, HIGH, 0.08, 0, HIGH / 2, WIDE / 2), box(trim, 0.08, HIGH, WIDE, -LEN / 2, HIGH / 2, 0), box(trim, 0.08, HIGH, WIDE, LEN / 2, HIGH / 2, 0));
    this.far = streetStrip(false, 11); this.near = streetStrip(true, 23);
    for (const [a, b] of WINDOWS) {
      this.scene.add(pane(a, b, this.far, zFar + 0.05, false), pane(a, b, this.near, zFar + 0.06, true));
      this.scene.add(box(trim, b - a + 0.06, 0.05, 0.1, (a + b) / 2, WIN_LOW, zFar + 0.04), box(trim, b - a + 0.06, 0.05, 0.1, (a + b) / 2, WIN_HIGH, zFar + 0.04));
    }
    // Benches along both walls (the cushion's top at SEAT_H, deep enough for a seated body), the yellow poles and the rail under the roof, the light strips.
    for (const z of [zFar + BENCH_Z, WIDE / 2 - BENCH_Z]) {
      const s = Math.sign(z);
      this.scene.add(box(seat, LEN - 1.2, 0.08, 0.5, -0.3, SEAT_H - 0.04, z), box(seat, LEN - 1.2, 0.55, 0.08, -0.3, SEAT_H + 0.3, z + s * 0.27), box(trim, LEN - 1.2, SEAT_H - 0.08, 0.44, -0.3, (SEAT_H - 0.08) / 2, z + s * 0.02));
      this.scene.add(box(pole, LEN - 0.6, 0.035, 0.035, 0, HIGH - 0.28, z - s * 0.35));
      this.scene.add(box(glow, LEN - 1, 0.03, 0.12, 0, HIGH - 0.035, z - s * 0.2));
    }
    for (const x of POLES) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, HIGH, 6), pole); p.position.set(x, HIGH / 2, POLE_Z); this.scene.add(p); }
  }

  /** Strangers on the far bench and one or two standing at the poles: built the first time (a few milliseconds each), then a different few ride each time. */
  private seat(): void {
    if (!this.people.length) {
      for (let i = 0; i < 7; i++) {
        const sim = new Sim(this.pack, randomAppearance(seededRandom(101 + i * 17), '', i % 2 ? 'male' : 'female'), `passenger${i}`);
        sim.holder.rotation.order = 'ZYX'; // a lean about the bus's long axis comes last, whatever way the body faces
        this.scene.add(sim.holder); this.people.push(sim);
      }
    }
    // Places on the far bench, the middle of the view first, so a narrow phone screen still has somebody opposite. The hips sit over the
    // middle of the cushion; the body is turned to face the aisle (+z), feet on the floor in front of the bench.
    const spots = [0.6, -0.45, 1.65, -1.5, 2.7], z = -WIDE / 2 + BENCH_Z + 0.04, ride = this.rider++, n = 2 + (ride % 3), stand = 1 + (ride % 2), count = this.people.length;
    this.people.forEach((sim) => { sim.holder.visible = false; sim.stop(); sim.holder.rotation.z = 0; });
    this.standing = [];
    for (let i = 0; i < n + stand; i++) {
      const sim = this.people[(i + ride * 2) % count];
      sim.holder.visible = true;
      if (i < n) { const x = spots[i]; sim.place({ x, z }, 0); sim.sit({ x, z, yaw: 0, h: SEAT_H, kind: 'table', stage: 0 }); continue; }
      // Standing in the aisle beside a pole, facing the front of the bus, one hand on the pole at shoulder height.
      const pole = STAND_AT[i - n], x = pole - 0.32;
      sim.place({ x, z: 0.02 }, Math.PI / 2); sim.yaw = Math.PI / 2;
      this.standing.push({ sim, hand: new THREE.Vector3(pole, 1.32, POLE_Z) });
    }
  }

  /** The ride starts: doors shut, the bus pulls away. */
  open(): void { this.t = 0; this.gone = 0; this.lastV = 0; this.lean = 0; this.calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; this.seat(); }

  /** `k` runs from 0 to 1 over the ride. The camera sways a little with the road, more at speed. */
  update(dt: number, k: number, aspect: number): void {
    this.t += dt;
    const v = speedAt(Math.min(1, k));
    this.gone += v * dt;
    this.far.offset.x = (this.gone * 0.35) / STRIP; // far houses drift
    this.near.offset.x = (this.gone * 1.6) / STRIP; // posts by the glass flick past
    const sway = Math.min(1, v / 11), reduce = this.calm ? 0.2 : 1;
    const bump = (Math.sin(this.t * 7.3) * 0.006 + Math.sin(this.t * 2.1) * 0.01) * sway * reduce;
    this.camera.position.set(0.15, 1.3 + bump, WIDE / 2 - 0.22);
    this.camera.lookAt(0.6 + Math.sin(this.t * 0.4) * 0.12 * reduce, 0.82 + bump * 0.5, -WIDE / 2);
    this.camera.rotation.z += Math.sin(this.t * 1.7) * 0.004 * sway * reduce;
    if (Math.abs(this.camera.aspect - aspect) > 1e-3) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }
    // Standing people lean a little against the pull of the bus as it speeds up and slows down, holding on.
    const pull = (v - this.lastV) / Math.max(dt, 1e-3); this.lastV = v;
    this.lean += (Math.max(-0.1, Math.min(0.1, pull * 0.03)) * reduce - this.lean) * (1 - Math.exp(-dt * 4));
    for (const s of this.standing) { s.sim.reach(s.hand, 0.3); s.sim.holder.rotation.z = this.lean; }
    for (const p of this.people) if (p.holder.visible) p.update(dt, 2);
    // Seated people rest their hands on their thighs, not out on armrests the bench does not have.
    for (const p of this.people) if (p.holder.visible && p.seat) for (const [side, dx] of HANDS) reach(p.person, side, hand.set(p.pos.x + dx, SEAT_H + 0.17, p.pos.z + 0.3), 1);
  }

  render(renderer: THREE.WebGLRenderer): void { renderer.render(this.scene, this.camera); }

  dispose(): void {
    for (const p of this.people) p.dispose();
    this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const k = m.material as THREE.Material | undefined; k?.dispose?.(); });
    this.far.dispose(); this.near.dispose();
  }
}
