import * as THREE from 'three';
import { SMOKING } from './cigarette';
import type { Sim } from './Sim';

interface Bit { o: THREE.Sprite | THREE.Mesh; life: number; ends: number; v: THREE.Vector3; size: number; grow: number; drop: boolean }
const at = new THREE.Vector3(), ashGeo = new THREE.BoxGeometry(0.014, 0.014, 0.014), buttGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.045, 6).rotateZ(Math.PI / 2);
const ashMat = new THREE.MeshBasicMaterial({ color: '#8d8a86' }), buttMat = new THREE.MeshBasicMaterial({ color: '#c98a4b' });

/** Cigarette smoke, breath, ash and butts. Everything follows from what people do, so other players see it as well. */
export class Smoke {
  private list: Bit[] = [];
  private next = 0;
  private was = new WeakMap<Sim, string>();
  constructor(private scene: THREE.Scene) {}

  private cloud(p: THREE.Vector3, v: THREE.Vector3, ends: number, size: number, grow: number): void {
    if (this.list.length > 90) return;
    const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), transparent: true, depthWrite: false, opacity: 0 }));
    o.position.copy(p); this.scene.add(o); this.list.push({ o, life: 0, ends, v, size, grow, drop: false });
  }
  private thing(geo: THREE.BufferGeometry, mat: THREE.Material, p: THREE.Vector3, v: THREE.Vector3, ends: number): void {
    const o = new THREE.Mesh(geo, mat); o.position.copy(p); this.scene.add(o); this.list.push({ o, life: 0, ends, v, size: 1, grow: 0, drop: true });
  }
  private act(s: Sim, from: string, to: string): void {
    const x = Math.sin(s.yaw), z = Math.cos(s.yaw), r = () => Math.random() - 0.5;
    // Breathed out after a drag, and after the first one that lights it. A vape's cloud is bigger and thicker.
    // A cough breathes it out in short bursts.
    if (to === 'cough') { s.person.bones.Head.getWorldPosition(at); at.x += x * 0.15; at.z += z * 0.15; for (let i = 0; i < 8; i++) { const k = 0.6 + Math.random() * 0.5; this.cloud(at, new THREE.Vector3(x * k + r() * 0.3, -0.05 + r() * 0.15, z * k + r() * 0.3), 1.6, 0.05, 0.2); } }
    if ((from === 'puff' || from === 'light') && to === 'cig' && !(from === 'light' && s.holding === 'vape')) {
      s.person.bones.Head.getWorldPosition(at); at.x += x * 0.17; at.z += z * 0.17; at.y += 0.05;
      const n = s.holding === 'vape' ? 22 : 12;
      for (let i = 0; i < n; i++) { const k = 0.35 + i * 0.07; this.cloud(at, new THREE.Vector3(x * k + r() * 0.14, 0.05 + r() * 0.1, z * k + r() * 0.14), 2.2 + Math.random(), 0.06, 0.24); }
    }
    s.person.bones.RightHand.getWorldPosition(at);
    if (to === 'ash') for (let i = 0; i < 7; i++) this.thing(ashGeo, ashMat, at, new THREE.Vector3(x * 0.2 + r() * 0.25, 0.1, z * 0.2 + r() * 0.25), 2.5);
    if (to === 'flick') this.thing(buttGeo, buttMat, at, new THREE.Vector3(x * 1.7 + r() * 0.3, 1.9, z * 1.7 + r() * 0.3), 25);
    // Into the urn: it drops straight in and is gone.
    if (to === 'bin') this.thing(buttGeo, buttMat, at, new THREE.Vector3(x * 0.3, 0, z * 0.3), 0.5);
  }
  update(dt: number, sims: Sim[]): void {
    const drift = (this.next -= dt) < 0;
    if (drift) this.next = 0.22;
    for (const s of sims) {
      const pose = s.animator.pose, old = this.was.get(s) ?? pose;
      if (pose !== old) this.act(s, old, pose);
      this.was.set(s, pose);
      if (drift && s.smoking) { s.person.bones.RightHand.getWorldPosition(at); at.y += 0.08; this.cloud(at, new THREE.Vector3(0, 0.28, 0), 2.2, 0.05, 0.13); }
    }
    this.list = this.list.filter((p) => {
      p.life += dt;
      if (p.drop) { if (p.o.position.y > 0.03) { p.v.y -= 9.8 * dt; p.o.position.addScaledVector(p.v, dt); p.o.rotation.z += dt * 9; p.o.position.y = Math.max(0.03, p.o.position.y); } }
      else {
        p.v.x *= 1 - dt * 1.3; p.v.z *= 1 - dt * 1.3;
        p.o.position.addScaledVector(p.v, dt); p.o.position.x += Math.sin(p.life * 3) * dt * 0.04;
        p.o.scale.setScalar(p.size + p.life * p.grow); (p.o.material as THREE.Material).opacity = Math.min(1, p.life * 8) * 0.3 * (1 - p.life / p.ends);
      }
      if (p.life < p.ends) return true;
      if (!p.drop) (p.o.material as THREE.Material).dispose();
      p.o.removeFromParent(); return false;
    });
  }
}
export const isSmoking = (pose: string) => SMOKING.includes(pose) && pose !== 'flick';

let puffTex: THREE.Texture | null = null;
function puff(): THREE.Texture {
  if (puffTex) return puffTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (puffTex = new THREE.CanvasTexture(c));
}
