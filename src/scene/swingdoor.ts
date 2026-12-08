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
  /** Seconds since the last person left the trigger zone; starts counting when nobody is near. */
  private closeTimer = 0;
  private readonly c: number;
  private readonly w: number;

  constructor(readonly spec: Doorway, material: DoorMaterial) {
    const door = buildDoor(spec, material, true);
    this.c = (spec.from + spec.to) / 2; this.w = spec.to - spec.from;
    this.root.add(door);
    // A bare frame has no leaf: turn nothing, not the frame itself (it stood across the passage as a brown post).
    this.hinge = door.children.find((o) => o.userData.hinge) ?? new THREE.Group();
    this.grip.position.set(0.88 * (this.w - 0.02) + 0.035, 1.1, 0);
    this.hinge.add(this.grip);
    if (spec.axis === 'x') this.root.position.set(this.c, 0, spec.at); else { this.root.position.set(spec.at, 0, this.c); this.root.rotation.y = -Math.PI / 2; }
  }

  /** Where a person is, along the wall from the middle of the doorway and across it (positive on the side the door opens towards when pulled from there). */
  private local(p: THREE.Vector3): [number, number] { return this.spec.axis === 'x' ? [p.x - this.c, p.z - this.spec.at] : [p.z - this.c, this.spec.at - p.x]; }

  /** Opens for anyone about to cross, without stopping them: the leaf is already swinging when they arrive. A hand reaches for the handle for show only.
   *  @param localSim The local player's sim; pass to detect whether they opened the door (for sound).
   *  @param calm True when prefers-reduced-motion is set: the door jumps to its final state instead of animating.
   *  @returns true on the frame the LOCAL player starts to open the door (play a sound then, not for guests). */
  update(dt: number, people: Sim[], localSim: Sim | null, calm: boolean): boolean {
    let who: Sim | null = null, whoZ = 9, near = false;
    for (const s of people) {
      const [along, across] = this.local(s.pos), side = Math.abs(along), dz = Math.abs(across);
      if (side < 1.6 && dz < 1.8) near = true;
      if (side < 0.9 && dz < 1.6 && (dz < 0.5 || s.crosses(this.spec.axis, this.spec.at)) && dz < whoZ) { who = s; whoZ = dz; }
    }
    if (!near && this.open === 0) { this.closeTimer = 0; return false; }
    // Count up while nobody is near; reset the moment someone enters the trigger zone.
    if (who) { this.closeTimer = 0; } else { this.closeTimer += dt; }
    const shouldClose = !who && this.closeTimer >= 0.5;
    if (who && this.open < 0.02) this.swing = this.local(who.pos)[1] > 0 ? 1 : -1;
    if (who && whoZ < 0.8 && this.open < 0.5) { this.grip.getWorldPosition(handle); who.reach(handle, 0.1); }
    const before = this.open;
    if (calm) {
      this.open = who ? 1 : shouldClose ? 0 : this.open;
    } else {
      this.open = who ? Math.min(1, this.open + dt * 3.6) : (shouldClose ? Math.max(0, this.open - dt * 1.2) : this.open);
    }
    this.hinge.rotation.y = this.swing * this.open * this.open * (3 - 2 * this.open) * 1.7;
    return before === 0 && this.open > 0 && localSim != null && who?.id === localSim.id;
  }
}
/** The doors of one floor: each stands closed in its doorway and swings when somebody takes the handle, like the street door. */
export class DoorSet {
  readonly root = new THREE.Group();
  constructor(readonly doors: SwingDoor[]) { this.root.name = 'doors'; for (const d of doors) this.root.add(d.root); }
  /** @returns true on a frame in which the local player started to open a door (play a sound then). */
  update(dt: number, people: Sim[], localSim: Sim | null, calm: boolean): boolean {
    let local = false;
    for (const d of this.doors) local = d.update(dt, people, localSim, calm) || local;
    return local;
  }
}

/** All doors of the hall, put in their doorways. A doorway the plan says nothing about gets its own door from DEFAULT_DOORS; one set to `open` gets nothing. */
export function buildDoors(doors: Record<string, DoorMaterial>): DoorSet {
  const out: SwingDoor[] = [];
  for (const d of DOORWAYS) {
    // The games room's way to the corridor always has its glass doors: a saved plan with only a frame there gets them too.
    const m = d.id === 'gamesBack' && doors[d.id] === 'frame' ? 'glass' : doors[d.id] ?? DEFAULT_DOORS[d.id];
    if (!m || m === 'open') continue;
    out.push(new SwingDoor(d, m));
  }
  return new DoorSet(out);
}
