import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

/** The glass of every mirror: wide enough for one person, a head taller. */
export const GLASS_W = 0.95, GLASS_H = 1.95;
/** The live reflection is drawn only this close: past it the glass is a plain shine (it costs a second drawing of the scene). */
const LIVE = 3.5;

const gold = new THREE.MeshLambertMaterial({ color: '#c9a04a' }), backing = new THREE.MeshLambertMaterial({ color: '#2b2116' });

/**
 * A standing mirror, the way into Задзеркалля and out of it. The glass shows the hero when they are near; `ripple` makes it shiver
 * as somebody steps through, `vanish` lets it fade away (the one in the maze, once the hero has walked out of it).
 * The group's origin is the foot of the glass; it faces +z.
 */
export class Mirror {
  readonly root = new THREE.Group();
  private glass: Reflector;
  private plain: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private shine: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private frame: THREE.Mesh[] = [];
  private rippleAt = -1;
  /** 1 while it stands, down to 0 as it vanishes. */
  private alpha = 1;
  private fading = false;

  constructor(legs = true) {
    const y = 0.12, w = GLASS_W, h = GLASS_H, t = 0.07;
    this.glass = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: 384, textureHeight: 768, color: 0xb8c8d0, clipBias: 0.003 });
    this.glass.position.set(0, y + h / 2, 0.012);
    this.plain = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#9fb6c4', transparent: true }));
    this.plain.position.copy(this.glass.position);
    // A soft streak of light across the glass: it reads as glass from far away, where there is no reflection.
    this.shine = new THREE.Mesh(new THREE.PlaneGeometry(0.18, h * 1.1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false }));
    this.shine.position.set(-0.18, y + h / 2, 0.016); this.shine.rotation.z = -0.35;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 48), new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.ring.position.set(0, y + h * 0.55, 0.02);
    const box = (bw: number, bh: number, bd: number, x: number, by: number, z: number, m: THREE.Material) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); b.position.set(x, by, z); this.frame.push(b); return b;
    };
    this.root.add(this.glass, this.plain, this.shine, this.ring,
      box(w + 0.02, h + 0.02, 0.05, 0, y + h / 2, -0.02, backing),
      box(t, h + 2 * t, 0.08, -(w + t) / 2, y + h / 2, 0, gold), box(t, h + 2 * t, 0.08, (w + t) / 2, y + h / 2, 0, gold),
      box(w + 2 * t, t, 0.08, 0, y + h + t / 2, 0, gold), box(w + 2 * t, t, 0.08, 0, y - t / 2, 0, gold),
      // A little crown on top.
      box(0.3, 0.1, 0.06, 0, y + h + t + 0.05, 0, gold));
    if (legs) for (const k of [-1, 1]) this.root.add(box(0.06, 0.12, 0.5, k * (w / 2 - 0.05), 0.06, -0.05, gold));
  }

  /** Back to standing (the maze's mirror, when somebody comes in again). */
  reset(): void { this.alpha = 1; this.fading = false; this.root.visible = true; this.paint(); }
  /** The glass shivers from the middle out: somebody is going through. */
  ripple(): void { this.rippleAt = 0; }
  /** Fades away for good (until `reset`). */
  vanish(): void { this.fading = true; }
  get gone(): boolean { return !this.root.visible; }

  update(dt: number, hero: THREE.Vector3, calm: boolean): void {
    if (!this.root.visible) return;
    const p = this.root.getWorldPosition(new THREE.Vector3()), near = Math.hypot(hero.x - p.x, hero.z - p.z) < LIVE;
    if (this.fading) { this.alpha = calm ? 0 : Math.max(0, this.alpha - dt / 1.4); this.paint(); if (this.alpha <= 0) this.root.visible = false; }
    const live = near && !this.fading;
    this.glass.visible = live; this.plain.visible = !live;
    if (this.rippleAt >= 0) {
      this.rippleAt += dt;
      const k = this.rippleAt / 0.9;
      this.ring.scale.setScalar(calm ? 2.6 : 1 + k * 3.2); this.ring.material.opacity = calm ? (k < 1 ? 0.5 : 0) : Math.max(0, 0.75 * (1 - k));
      if (k >= 1) this.rippleAt = -1;
    }
  }
  private paint(): void {
    for (const m of this.frame) { const mat = m.material as THREE.MeshLambertMaterial; if (mat.transparent !== this.alpha < 1) { m.material = mat.clone(); (m.material as THREE.Material).transparent = this.alpha < 1; } (m.material as THREE.Material).opacity = this.alpha; }
    this.plain.material.opacity = this.alpha; this.shine.material.opacity = 0.16 * this.alpha;
  }
}
