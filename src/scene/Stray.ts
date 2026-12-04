import * as THREE from 'three';
import type { Pack } from '../models/pack';
import { GAP, type Spot } from '../models/pets';
import { Pet } from './Pet';

const some = (from: number, to: number) => from + Math.random() * (to - from);

/** The cat that lives in a hole in the park. It strolls around its home, sits down, and goes back inside now and then. */
export class Stray {
  readonly pet: Pet;
  /** The cat follows this point the way a pet follows its owner. */
  private lead: Spot; private to: Spot;
  private next = some(3, 7);
  private stay = some(60, 150);
  private going = false;

  constructor(scene: THREE.Scene, pack: Pack, kind: string, private home: Spot, private roam: Spot) {
    this.pet = new Pet(pack, kind, 'stray'); this.lead = { ...home }; this.to = { ...home };
    this.enter(); scene.add(this.pet.group);
  }
  get out() { return this.pet.group.visible; }
  private enter(): void { this.lead = { ...this.home }; this.to = { ...this.home }; this.pet.place(this.home, Math.PI); this.pet.pos.set(this.home.x, 0, this.home.z); }
  /** It stays where it is for a while when somebody strokes it. */
  cuddle(): void { this.pet.cuddle(); this.going = false; this.to = { ...this.lead }; this.next = some(8, 12); this.stay = Math.max(this.stay, 20); }

  update(dt: number): void {
    const p = this.pet.pos, h = this.home;
    this.stay -= dt;
    if (!this.out) { this.pet.appetite.tick(dt); if (this.stay < 0) { this.enter(); this.pet.group.visible = true; this.stay = some(60, 150); this.next = 1; } return; }
    if (!this.going && this.stay < 0) {
      // The cat stops a little behind the point it follows, so the point goes past the hole.
      const d = Math.hypot(h.x - p.x, h.z - p.z) || 1;
      this.going = true; this.stay = 12; this.to = { x: h.x + ((h.x - p.x) / d) * GAP, z: h.z + ((h.z - p.z) / d) * GAP };
    }
    if (this.going && (Math.hypot(h.x - p.x, h.z - p.z) < 0.25 || this.stay < 0)) { this.going = false; this.pet.group.visible = false; this.stay = some(40, 100); return; }
    if (!this.going && (this.next -= dt) < 0) { this.next = some(6, 14); this.to = { x: h.x + some(-1, 1) * this.roam.x, z: h.z + some(-1, 1) * this.roam.z }; }
    const dx = this.to.x - this.lead.x, dz = this.to.z - this.lead.z, d = Math.hypot(dx, dz), step = Math.min(d, 0.7 * dt);
    if (d > 0.001) { this.lead.x += (dx / d) * step; this.lead.z += (dz / d) * step; }
    this.pet.update(dt, this.lead, this.pet.group.rotation.y, 0.7);
  }
}
