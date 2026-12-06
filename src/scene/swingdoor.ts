import * as THREE from 'three';
import { DEFAULT_DOORS, DOORWAYS, type Doorway } from '../game/layout';
import type { DoorMaterial } from '../game/plan-types';
import { buildDoor } from './doors';
import type { Sim } from './Sim';

const handle = new THREE.Vector3();

/**
 * A door that stays shut in its doorway until somebody takes the handle, and swings away from them: the street door's way, for every door inside.
 * `spec.axis` is the direction the wall runs in: `x` walls are crossed along z, `z` walls along x.
 */
export class SwingDoor {
  readonly root = new THREE.Group();
  private hinge: THREE.Object3D;
  private grip = new THREE.Object3D();
  private open = 0;
  private swing = 1;
  private opener: Sim | null = null;
  private held = 0;
  private readonly c: number;
  private readonly w: number;

  constructor(readonly spec: Doorway, material: DoorMaterial) {
    const door = buildDoor(spec, material, true);
    this.c = (spec.from + spec.to) / 2; this.w = spec.to - spec.from;
    this.root.add(door);
    this.hinge = door.children.find((o) => o.userData.hinge) ?? door;
    this.grip.position.set(0.88 * (this.w - 0.02) + 0.035, 1.1, 0);
    this.hinge.add(this.grip);
    if (spec.axis === 'x') this.root.position.set(this.c, 0, spec.at); else { this.root.position.set(spec.at, 0, this.c); this.root.rotation.y = -Math.PI / 2; }
  }

  /** Where a person is, along the wall from the middle of the doorway and across it (positive on the side the door opens towards when pulled from there). */
  private local(p: THREE.Vector3): [number, number] { return this.spec.axis === 'x' ? [p.x - this.c, p.z - this.spec.at] : [p.z - this.c, this.spec.at - p.x]; }

  /** Marks the people who hold this door's handle (`held`) and swings the leaf. @returns true on the frame the door starts to open. */
  update(dt: number, people: Sim[]): boolean {
    let next: Sim | null = null, busy = false, near = false;
    for (const s of people) {
      const [along, across] = this.local(s.pos), side = Math.abs(along), dz = Math.abs(across);
      if (side < 1.6 && dz < 1.6) near = true;
      const holds = this.open < 0.6 && side < 0.75 && dz < 0.9 && dz > 0.12 && s.crosses(this.spec.axis, this.spec.at);
      if (holds) s.held = true;
      if (holds && (!next || s === this.opener)) next = s;
      if (side < 0.7 && dz < 0.6 && this.open > 0.3) busy = true;
    }
    if (!near && this.open === 0 && !this.opener) return false;
    if (next !== this.opener) { this.opener = next; this.held = 0; }
    if (next) {
      this.held += dt;
      const front = this.local(next.pos)[1] > 0, x = this.spec.axis === 'x';
      if (this.open < 0.02) this.swing = front ? 1 : -1;
      next.yaw = x ? (front ? Math.PI : 0) : (front ? -Math.PI / 2 : Math.PI / 2);
      const k = 1 - Math.exp(-dt * 6);
      if (x) next.pos.x += (this.c + 0.12 - next.pos.x) * k; else next.pos.z += (this.c + 0.12 - next.pos.z) * k;
      this.grip.getWorldPosition(handle); next.reach(handle, 0.12);
    }
    const before = this.open;
    this.open = this.held > 0.32 || busy ? Math.min(1, this.open + dt * 2.2) : Math.max(0, this.open - dt * 1.1);
    this.hinge.rotation.y = this.swing * this.open * this.open * (3 - 2 * this.open) * 1.7;
    return before === 0 && this.open > 0;
  }
}
/** The doors of one floor: each stands closed in its doorway and swings when somebody takes the handle, like the street door. */
export class DoorSet {
  readonly root = new THREE.Group();
  constructor(readonly doors: SwingDoor[]) { this.root.name = 'doors'; for (const d of doors) this.root.add(d.root); }
  /** @returns true on a frame in which a door started to open. */
  update(dt: number, people: Sim[]): boolean {
    let started = false;
    for (const d of this.doors) started = d.update(dt, people) || started;
    return started;
  }
}

/** All doors of the hall, put in their doorways. A doorway the plan says nothing about gets its own door from DEFAULT_DOORS; one set to `open` gets nothing. */
export function buildDoors(doors: Record<string, DoorMaterial>): DoorSet {
  const out: SwingDoor[] = [];
  for (const d of DOORWAYS) {
    const m = doors[d.id] ?? DEFAULT_DOORS[d.id];
    if (!m || m === 'open') continue;
    out.push(new SwingDoor(d, m));
  }
  return new DoorSet(out);
}
