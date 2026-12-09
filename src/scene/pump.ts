import * as THREE from 'three';
import { FLOOR_HEIGHT } from '../game/interior';
import { LIFT, PUMP, type PumpView } from '../game/pump';
import type { Point } from '../game/logic';
import { sign } from './sign';

const Y = FLOOR_HEIGHT.basement;
const steel = new THREE.MeshStandardMaterial({ color: '#a9b1ba', metalness: 0.5, roughness: 0.5, emissive: '#262b31' }), dark = new THREE.MeshStandardMaterial({ color: '#3d434a', metalness: 0.4, roughness: 0.7, emissive: '#14171a' });
const wood = new THREE.MeshStandardMaterial({ color: '#7a5a32', roughness: 0.9 }), brass = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.7, roughness: 0.35, emissive: '#3a2a08' });
const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const invisible = new THREE.MeshBasicMaterial({ visible: false });

/** The goods lift at the cellar's south wall, and the crates with the pump's parts (game/pump). Loaded after the first screen. */
export class PumpWorld {
  readonly root = new THREE.Group();
  /** What a click can hit: the lift and each part. */
  readonly pickers: THREE.Object3D[] = [];
  private lamp = new THREE.MeshBasicMaterial({ color: '#41d18a', fog: false });
  private doors: THREE.Mesh[] = [];
  private crates: { group: THREE.Group; ring: THREE.Mesh; beam: THREE.Mesh }[] = [];
  private view: PumpView | null = null;
  /** Seconds into the lift's trip (doors close, hum, open); negative while it stands. */
  private trip = -1;
  private loaded = 0;
  private time = 0;

  constructor() {
    const lift = new THREE.Group();
    lift.position.set(LIFT.x, Y, LIFT.z); lift.rotation.y = Math.PI;
    lift.add(box(dark, 1.5, 2.4, 0.06, 0, 1.2, -0.3), box(steel, 0.14, 2.5, 0.56, -0.8, 1.25, 0), box(steel, 0.14, 2.5, 0.56, 0.8, 1.25, 0), box(steel, 1.74, 0.3, 0.56, 0, 2.6, 0), box(dark, 1.5, 0.04, 0.64, 0, 0.02, 0));
    for (const side of [-1, 1]) { const d = box(steel, 0.68, 2.2, 0.05, side * 0.35, 1.2, 0.3); this.doors.push(d); lift.add(d); }
    const board = sign('ВАНТАЖНИЙ ЛІФТ', 1.4, 0.24); board.position.set(0, 2.62, 0.29); lift.add(board);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), this.lamp); lamp.position.set(0.98, 1.5, 0.2); lift.add(box(dark, 0.14, 0.3, 0.06, 0.98, 1.4, 0.2), lamp);
    const pick = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.7, 1), invisible); pick.position.set(0, 1.35, 0.1); pick.userData = { pump: 'lift', floorLayer: 'basement' }; lift.add(pick);
    this.pickers.push(pick); this.root.add(lift);
    this.root.visible = false; this.shut(0);
    // The crates are made once and moved about: one for each part there can be.
    for (let i = 0; i < PUMP.parts; i++) {
      const group = new THREE.Group();
      const part = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 14), brass); part.position.y = 0.42;
      const flange = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 8, 16), brass); flange.rotation.x = Math.PI / 2; flange.position.y = 0.3;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#38e0ff', transparent: true, opacity: 0.7, fog: false, depthWrite: false })); ring.position.y = 0.02;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 8), new THREE.MeshBasicMaterial({ color: '#38e0ff', transparent: true, opacity: 0.35, fog: false, depthWrite: false })); beam.position.y = 1.1;
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), invisible); hit.position.y = 0.45; hit.userData = { pump: 'part', part: i, floorLayer: 'basement' };
      group.add(box(wood, 0.5, 0.26, 0.4, 0, 0.13, 0), part, flange, ring, beam, hit); group.visible = false;
      this.crates.push({ group, ring, beam }); this.pickers.push(hit); this.root.add(group);
    }
  }
  /** `spot` says where a part lies: the nearest free place in its cell. */
  set(view: PumpView | null, spot: (col: number, row: number) => Point): void {
    this.view = view;
    this.crates.forEach((c, i) => {
      const part = view?.broken ? view.parts[i] : undefined;
      c.group.visible = part?.state === 'free';
      if (part) { const at = spot(part.col, part.row); c.group.position.set(at.x, Y, at.z); }
    });
    const loaded = view?.broken ? view.parts.filter((p) => p.state === 'loaded').length : 0;
    if (loaded > this.loaded || view?.end === 'fixed') this.trip = 0;
    this.loaded = loaded;
  }
  /** Where part `i` lies, for walking to it; null when there is none. */
  at(i: number): Point | null { const c = this.crates[i]; return c?.group.visible ? { x: c.group.position.x, z: c.group.position.z } : null; }
  private shut(k: number): void { this.doors.forEach((d, n) => { d.position.x = (n ? 1 : -1) * (1.05 - 0.72 * k); }); }
  /** Moves the lift's doors, its lamp and the crates' glow. `calm` is the reduced-motion setting: nothing pulses and the doors do not slide.
   * Answers true at the moment the doors have closed. */
  update(dt: number, calm: boolean): boolean {
    this.time += dt;
    let closed = false;
    if (this.trip >= 0) {
      const before = this.trip; this.trip += dt;
      closed = before < 0.45 && this.trip >= 0.45;
      this.shut(calm ? (this.trip < 1.3 ? 1 : 0) : this.trip < 0.45 ? this.trip / 0.45 : this.trip < 1.3 ? 1 : Math.max(0, 1 - (this.trip - 1.3) / 0.5));
      if (this.trip > 1.9) { this.trip = -1; this.shut(0); }
    }
    this.lamp.color.set(!this.view?.broken ? '#41d18a' : calm || Math.sin(this.time * 4) > 0 ? '#ffb23d' : '#6b4a14');
    for (const c of this.crates) if (c.group.visible) { const k = calm ? 1 : 0.65 + 0.35 * Math.sin(this.time * 3); (c.ring.material as THREE.MeshBasicMaterial).opacity = 0.7 * k; (c.beam.material as THREE.MeshBasicMaterial).opacity = 0.3 * k; }
    return closed;
  }
}
