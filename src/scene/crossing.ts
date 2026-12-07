import * as THREE from 'three';
import { CROSSING, ROAD, onZebra } from '../game/layout';
import { COP_SIGHT, copAt } from '../game/patrol';
import { serverNow } from '../net/clock';
import type { Signal } from '../game/lights';
import { DEFAULT_APPEARANCE, type Appearance } from '../models/look';
import type { Pack } from '../models/pack';
import { THEME } from '../game/theme';
import { Builder, streetMaterial } from './build';
import { Sim } from './Sim';

const UNLIT = '#2a2a2e', RED = '#ff3b30', AMBER = '#ffb020', GREEN = '#38e07a';
const lamp = (c = UNLIT) => new THREE.MeshBasicMaterial({ color: c });
/** The officer on duty: a dark uniform and a cap. */
const OFFICER: Appearance = { ...DEFAULT_APPEARANCE, name: 'Постовий', gender: 'male', outfit: 'trucker', hair: 'commuter', hat: 'trucker', outer: 'jacket', outerColor: '#2c4a7c', topColor: '#2c4a7c', layerColor: '#2c4a7c', bottomColor: '#1b2a44', shoeColor: '#15151a', hairColor: '#3a2a20', skin: '#eab38c', beard: '', glasses: '', extra: '' };

/**
 * The zebra, its two kinds of traffic light, and the officer who watches it. The lamps are small meshes of their own (the street itself is one merged mesh)
 * whose colours follow the shared signal, five materials in all.
 */
export class Crossing {
  readonly root = new THREE.Group();
  readonly cop: Sim;
  private carRed = lamp(); private carAmber = lamp(); private carGreen = lamp(); private walkRed = lamp(); private walkGreen = lamp();
  private blink = 0;
  private told = 0;

  constructor(pack: Pack) {
    const b = new Builder(pack, streetMaterial), X = THEME.christmas, paint = X ? '#ffffff' : '#f2efe6';
    // Stripes run along the road, one after another across it, kerb to kerb. The pavement stays bare: paint there looked like slabs lying on the slabs.
    for (let z = ROAD.z0 + 0.3; z < ROAD.z1 - 0.2; z += 0.95) b.box(paint, CROSSING.w, 0.02, 0.5, CROSSING.x, -0.085, z);
    // Two posts for people on foot, one on each pavement, and one for each direction of cars. Every head shows on both faces.
    const pole = (x: number, z: number, h: number) => { b.cyl('#3b3f45', 0.05, 0.06, h, x, h / 2, z, 8); b.box('#23262b', 0.34, h > 2.5 ? 0.9 : 0.58, 0.3, x, h - (h > 2.5 ? 0.45 : 0.29), z); };
    const east = CROSSING.x + CROSSING.w / 2 + 0.55, west = CROSSING.x - CROSSING.w / 2 - 1.4, near = ROAD.z0 - 0.45, far = ROAD.z1 + 0.5;
    pole(east, near, 2.3); pole(east, far, 2.3); pole(west, far, 3.0); pole(east + 1.5, near, 3.0);
    b.build(this.root, false);
    const face = (m: THREE.Material, x: number, y: number, z: number, side: 'z' | 'x') => { for (const s of [1, -1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.03), m); q.position.set(x + (side === 'x' ? s * 0.16 : 0), y, z + (side === 'z' ? s * 0.16 : 0)); if (side === 'x') q.rotation.y = Math.PI / 2; this.root.add(q); } };
    for (const z of [near, far]) { face(this.walkRed, east, 2.3 - 0.14, z, 'z'); face(this.walkGreen, east, 2.3 - 0.43, z, 'z'); }
    for (const [x, z] of [[west, far], [east + 1.5, near]] as const) { face(this.carRed, x, 3.0 - 0.17, z, 'x'); face(this.carAmber, x, 3.0 - 0.45, z, 'x'); face(this.carGreen, x, 3.0 - 0.73, z, 'x'); }
    this.cop = new Sim(pack, OFFICER, 'cop');
    const at = copAt(serverNow()); this.cop.place({ x: at.x, z: at.z }, at.yaw);
    this.root.add(this.cop.holder);
  }

  /** Colours the lamps, keeps the officer's eyes on the crowd, and lets people hear him. */
  update(dt: number, sig: Signal, person: THREE.Vector3, cam: THREE.Vector3): void {
    this.blink += dt;
    const on = (m: THREE.MeshBasicMaterial, lit: boolean, c: string) => m.color.set(lit ? c : UNLIT);
    on(this.carRed, sig.cars === 'red', RED); on(this.carAmber, sig.cars === 'amber', AMBER); on(this.carGreen, sig.cars === 'green', GREEN);
    on(this.walkRed, sig.walk === 'red', RED); on(this.walkGreen, sig.walk === 'green' || (sig.walk === 'flash' && Math.floor(this.blink * 3) % 2 === 0), GREEN);
    // He walks his beat; where he is depends only on the shared clock. A person within sight gets a glance.
    const at = copAt(serverNow()), d = Math.hypot(person.x - at.x, person.z - at.z);
    this.cop.pos.set(at.x, 0, at.z); this.cop.pace = at.moving ? 1.4 : 0; this.cop.animator.pose = at.moving ? 'walk' : 'idle';
    this.cop.yaw = !at.moving && d < COP_SIGHT ? Math.atan2(person.x - at.x, person.z - at.z) : at.yaw;
    this.told = Math.max(0, this.told - dt);
    this.cop.update(dt, this.cop.pos.distanceTo(cam));
  }

  /** True while the player is on the road part of the zebra. */
  static on(p: { x: number; z: number }): boolean { return onZebra(p); }
  /** The officer blows the whistle and says why. */
  fine(): void { this.cop.say('Червоне світло! Обережно'); this.told = 3; }
  /** How close the officer is to a point, for "does he see you". */
  distance(p: { x: number; z: number }): number { const c = copAt(serverNow()); return Math.hypot(p.x - c.x, p.z - c.z); }
}
