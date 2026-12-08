import * as THREE from 'three';

/**
 * A ghostly puff: a person appears out of nowhere or dissolves into it (joined the hall, left it, lost the connection). A ring of soft
 * white clouds swells and rises around the body and fades; the figure itself grows in or shrinks away inside it, so nobody pops.
 * Sprites from one shared texture, drawn once on a canvas; a few dozen at most are alive at a time.
 */
const LIFE = 1.1, CLOUDS = 14;
let cloud: THREE.Texture | null | undefined;
function cloudTexture(): THREE.Texture | null {
  if (cloud !== undefined) return cloud;
  const c = typeof document === 'undefined' ? null : document.createElement('canvas'), g = c?.getContext('2d');
  if (!c || !g) return (cloud = null);
  c.width = c.height = 64;
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(0.45, 'rgba(232,240,255,0.55)'); r.addColorStop(1, 'rgba(220,230,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return (cloud = new THREE.CanvasTexture(c));
}

type One = { group: THREE.Group; age: number; clouds: { s: THREE.Sprite; v: THREE.Vector3; size: number }[]; who: THREE.Object3D | null; grow: boolean; done?: () => void };

export class Puffs {
  private live: One[] = [];
  constructor(private scene: THREE.Scene) {}

  /**
   * A puff at `at`. `who` is the figure: with `grow` it swells from nothing inside the cloud, without it shrinks into it and `done`
   * runs once it is gone (the caller then removes it for good).
   */
  burst(at: THREE.Vector3, who: THREE.Object3D | null, grow: boolean, done?: () => void): void {
    const map = cloudTexture();
    if (!map) { who?.scale.setScalar(grow ? 1 : 0); done?.(); return; }
    const group = new THREE.Group(); group.position.copy(at); this.scene.add(group);
    const clouds = Array.from({ length: CLOUDS }, (_, i) => {
      const a = (i / CLOUDS) * Math.PI * 2 + Math.random() * 0.4, y = 0.15 + Math.random() * 1.5;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
      s.position.set(Math.cos(a) * 0.18, y, Math.sin(a) * 0.18); s.renderOrder = 9; group.add(s);
      return { s, v: new THREE.Vector3(Math.cos(a) * (0.5 + Math.random() * 0.4), 0.35 + Math.random() * 0.5, Math.sin(a) * (0.5 + Math.random() * 0.4)), size: 0.35 + Math.random() * 0.35 };
    });
    if (who) who.scale.setScalar(grow ? 0.01 : 1);
    this.live.push({ group, age: 0, clouds, who, grow, done });
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i]; p.age += dt;
      const k = Math.min(1, p.age / LIFE);
      for (const c of p.clouds) {
        c.s.position.addScaledVector(c.v, dt * (1 - k));
        c.s.scale.setScalar(c.size * (0.6 + k * 1.4));
        (c.s.material as THREE.SpriteMaterial).opacity = Math.min(1, k * 6) * (1 - k) * 0.9;
      }
      // The figure: in through the thick of the cloud (a third of its life), or out in the same time.
      const f = Math.min(1, p.age / (LIFE * 0.35)), ease = f * f * (3 - 2 * f);
      if (p.who) p.who.scale.setScalar(Math.max(0.01, p.grow ? ease : 1 - ease));
      if (!p.grow && f >= 1 && p.done) { const d = p.done; p.done = undefined; d(); }
      if (k >= 1) {
        for (const c of p.clouds) (c.s.material as THREE.Material).dispose();
        p.group.removeFromParent(); this.live.splice(i, 1);
        if (p.grow && p.who) p.who.scale.setScalar(1);
      }
    }
  }
}
