import * as THREE from 'three';
import type { NavGrid } from '../game/logic';
import { audioIfReady, channel, isDeaf, noiseBuffer } from '../ui/sound';

const calm = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Shades in the cellar: now and then a dark figure stands at the far side of the room, in view behind the hero, drifts a few steps and is gone.
 * Each one comes with a creak or a whisper from its side (ui/sound), which is its sound twin. They never touch the hero, block a way or
 * follow anyone: they fade as soon as the hero comes within a few metres. With reduced motion they do not drift, only fade in and out.
 */
export class Shades {
  readonly root = new THREE.Group();
  private figures: { mesh: THREE.Group; mat: THREE.MeshBasicMaterial; t: number; life: number; vx: number; vz: number }[] = [];
  private wait = 6;
  private dir = new THREE.Vector3();

  constructor() {
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#07060b', transparent: true, opacity: 0, depthWrite: false, fog: false });
      const mesh = new THREE.Group();
      // A tall thin body that frays towards the floor, a head, and drooping shoulders: read as a person only at a glance.
      mesh.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.05, 1.45, 7).translate(0, 0.9, 0), mat));
      mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6).translate(0, 1.78, 0), mat));
      mesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.16).translate(0, 1.52, 0), mat));
      mesh.visible = false; this.root.add(mesh);
      this.figures.push({ mesh, mat, t: 0, life: 0, vx: 0, vz: 0 });
    }
  }

  /** The cellar's drone on or off (called about once a second; silent until the first tap). */
  bed(on: boolean): void { cellarBed(on); }
  /** `on` while the hero is in the cellar; `often`: they come more often. */
  update(dt: number, on: boolean, nav: NavGrid, hero: THREE.Vector3, camera: THREE.Camera, often = false): void {
    for (const f of this.figures) {
      if (!f.mesh.visible) continue;
      f.t += dt;
      const near = Math.hypot(f.mesh.position.x - hero.x, f.mesh.position.z - hero.z) < 3;
      if (near || !on) f.life = Math.min(f.life, f.t + 0.4);
      if (!calm()) { f.mesh.position.x += f.vx * dt; f.mesh.position.z += f.vz * dt; }
      const k = Math.min(1, f.t / 0.8, Math.max(0, (f.life - f.t) / 0.6));
      f.mat.opacity = 0.82 * k;
      if (f.t >= f.life) f.mesh.visible = false;
    }
    if (!on) { this.wait = 5; return; }
    if ((this.wait -= dt) > 0) return;
    this.wait = often ? 3 + Math.random() * 4 : 9 + Math.random() * 10;
    const f = this.figures.find((x) => !x.mesh.visible);
    if (!f) return;
    // A free spot 5 to 9 m ahead of the lens, past the hero, up to 40° off the middle of the view.
    camera.getWorldDirection(this.dir);
    const a0 = Math.atan2(this.dir.x, this.dir.z);
    for (let tries = 0; tries < 12; tries++) {
      const a = a0 + (Math.random() - 0.5) * 1.4, r = 5 + Math.random() * 4, x = hero.x + Math.sin(a) * r, z = hero.z + Math.cos(a) * r;
      if (!nav.isFree(x, z) || nav.path({ x: hero.x, z: hero.z }, { x, z }).length === 0) continue;
      const side = Math.sign(Math.sin(a - a0)) || 1, speed = 0.35 + Math.random() * 0.3;
      f.mesh.position.set(x, hero.y, z); f.mesh.rotation.y = a + Math.PI;
      f.vx = Math.cos(a0) * side * speed; f.vz = -Math.sin(a0) * side * speed;
      f.t = 0; f.life = 3 + Math.random() * 2; f.mesh.visible = true;
      cellarScare(Math.random() < 0.5 ? 'creak' : 'whisper', side * 0.7);
      return;
    }
  }
}

/**
 * The cellar: a low, slowly breathing drone while the player is down there, and now and then a creak or a whisper.
 * Visual twins: the dark (scene/Stage mood) for the drone, and a shade crossing the far side of the room (scene/shades) for each creak or whisper.
 */
let cellar: { gain: GainNode } | null = null;
function cellarBed(on: boolean): void {
  on &&= !isDeaf();
  if (!on && !cellar) return;
  // Silent until the first tap has made the context.
  const c = audioIfReady();
  if (!c) return;
  if (!cellar) {
    const gain = c.createGain(), low = c.createBiquadFilter(), lfo = c.createOscillator(), depth = c.createGain();
    gain.gain.value = 0; low.type = 'lowpass'; low.frequency.value = 180; low.connect(gain).connect(channel('fx'));
    for (const f of [46, 49.3, 69]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = c.createGain(); g.gain.value = f > 60 ? 0.25 : 0.5; o.connect(g).connect(low); o.start(); }
    const s = c.createBufferSource(), bp = c.createBiquadFilter(); s.buffer = noiseBuffer(c, 3); s.loop = true; bp.type = 'bandpass'; bp.frequency.value = 120; s.connect(bp).connect(low); s.start();
    lfo.frequency.value = 0.09; depth.gain.value = 70; lfo.connect(depth).connect(low.frequency); lfo.start();
    cellar = { gain };
  }
  cellar.gain.gain.setTargetAtTime(on ? 0.09 : 0, c.currentTime, on ? 1.5 : 0.4);
}
/** An old board creaking somewhere, or a whisper behind the player. `pan` is -1 left to 1 right. */
function cellarScare(kind: 'creak' | 'whisper', pan = 0): void {
  const c = audioIfReady();
  if (!c || isDeaf() || !cellar) return;
  const t = c.currentTime, p = c.createStereoPanner(), g = c.createGain(), f = c.createBiquadFilter(), s = c.createBufferSource();
  p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(channel('fx'));
  if (kind === 'creak') {
    // A slow saw scraped through a narrow band: wood under weight.
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(140, t + 0.5); o.frequency.linearRampToValueAtTime(80, t + 1.1);
    f.type = 'bandpass'; f.Q.value = 9; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1100, t + 1.1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.15); g.gain.linearRampToValueAtTime(0.03, t + 0.7); g.gain.linearRampToValueAtTime(0, t + 1.2);
    o.connect(f).connect(g).connect(p); o.start(t); o.stop(t + 1.25);
  } else {
    // Breath through a moving formant: a word you almost hear.
    s.buffer = noiseBuffer(c, 1.6); f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(1800, t); f.frequency.linearRampToValueAtTime(2600, t + 0.4); f.frequency.linearRampToValueAtTime(1400, t + 1.4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.3); g.gain.linearRampToValueAtTime(0.02, t + 0.9); g.gain.linearRampToValueAtTime(0, t + 1.5);
    s.connect(f).connect(g).connect(p); s.start(t); s.stop(t + 1.6);
  }
}
