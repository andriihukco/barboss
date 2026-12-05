import * as THREE from 'three';
import type { Point } from '../game/logic';
import type { Pack } from '../models/pack';
import { streetMaterial } from './build';

/** Where the middle of the bus stands at its stop, and where its doors open onto the pavement. */
const STOP_X = -7.2, DOORS: Point = { x: -6, z: 7.9 }, WAIT = 9, AWAY = 45;
interface Car { m: THREE.Object3D; z: number; dir: 1 | -1; v: number; max: number; half: number; hold?: number; wild?: boolean; /** Lane centre, sideways offset now and wanted, seconds stuck behind somebody. */ base: number; off: number; to: number; stuck: number; mats?: THREE.MeshLambertMaterial[]; fade?: number }

/**
 * The pack's open bus swings its doors out on both sides, so one of them would open into the traffic. The bus drives left in the near lane
 * and its model is turned a quarter turn, so the model's -x side faces the pavement: keep the open doors there and the shut ones on the road side.
 */
function pavementDoors(pack: Pack): THREE.BufferGeometry {
  const open = pack.asset('apron-bus-open'), shut = pack.asset('apron-bus');
  // Plain geometry without corners and colours (a stand-in in tests) is used as it is.
  if (![open, shut].every((g) => g.index && g.getAttribute('normal') && g.getAttribute('color'))) return open;
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  const take = (g: THREE.BufferGeometry, keep: (x: number) => boolean) => {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color'), idx = g.index!.array;
    for (let t = 0; t < idx.length; t += 3) {
      const tri = [idx[t], idx[t + 1], idx[t + 2]];
      if (!keep((p.getX(tri[0]) + p.getX(tri[1]) + p.getX(tri[2])) / 3)) continue;
      for (const i of tri) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.getX(i), c.getY(i), c.getZ(i)); }
    }
    g.dispose();
  };
  take(open, (x) => x <= 0); take(shut, (x) => x > 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** People drive on the right: the near lane goes left, the far one goes right. Nobody drives into the car ahead. */
export class Traffic {
  private cars: Car[] = [];
  private bus: Car; private open: THREE.Object3D; private shut: THREE.Object3D;
  private stopped = 0; private served = false; private away = 8;

  constructor(private pack: Pack, private root: THREE.Object3D) {
    this.add('taxi-cab', -1, 12, 2.35, 10); this.add('passenger-car', 1, 11, 2.35, -30); this.add('delivery-van', 1, 9, 2.82, 12);
    this.open = new THREE.Mesh(pavementDoors(pack), streetMaterial.clone()); this.shut = this.mesh('apron-bus');
    const g = new THREE.Group(); g.add(this.open, this.shut);
    this.bus = this.join(g, -1, 10, 6.6, 70); this.open.visible = false;
  }
  private mesh(key: string) { return new THREE.Mesh(this.pack.asset(key), streetMaterial.clone()); }
  private add(key: string, dir: 1 | -1, max: number, half: number, x: number) { return this.join(this.mesh(key), dir, max, half, x); }
  private join(m: THREE.Object3D, dir: 1 | -1, max: number, half: number, x: number): Car {
    const z = dir < 0 ? 9.95 : 13, c: Car = { m, z, base: z, off: 0, to: 0, stuck: 0, dir, v: max, max, half };
    c.mats = []; m.traverse((o) => { const k = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined; if (k) c.mats!.push(k); }); c.fade = 1;
    m.position.set(x, -0.1, c.z); m.rotation.y = (dir * Math.PI) / 2; this.root.add(m); this.cars.push(c);
    return c;
  }
  /** A moving vehicle that is running somebody over, if any. The car stops for a few seconds afterwards. */
  hit(p: THREE.Vector3): { dir: 1 | -1; v: number } | null {
    for (const c of this.cars) {
      if (c === this.bus && this.away > 0) continue;
      if (c.wild && c.v > 0.7 && Math.abs(p.z - c.z) < (c === this.bus ? 1.5 : 1.15) && Math.abs(p.x - c.m.position.x) < c.half + 0.2) { const r = { dir: c.dir, v: c.v }; c.hold = 5; return r; }
    }
    return null;
  }
  /** A car that keeps its lane and is not a wild driver: nobody walks through it. */
  overlaps(p: THREE.Vector3): boolean {
    for (const c of this.cars) if (!c.wild && c.m.visible && !(c === this.bus && this.away > 0) && Math.abs(p.z - c.z) < (c === this.bus ? 1.4 : 1.05) && Math.abs(p.x - c.m.position.x) < c.half + 0.15) return true;
    return false;
  }
  /** Test trigger: a wild car comes down the player's lane. */
  strike(p: THREE.Vector3): void {
    const c = this.cars.find((o) => o !== this.bus && (o.dir < 0) === (p.z < 11.5)) ?? this.cars[0];
    c.wild = true; c.hold = 0; c.m.position.x = p.x - c.dir * 16; c.v = c.max * 1.5;
  }
  /** Nobody comes down the other lane for the next 35 metres, so a car may pull out round an obstacle. */
  private laneClear(c: Car): boolean {
    return !this.cars.some((o) => o.dir !== c.dir && o.m.visible && !(o === this.bus && this.away > 0) && (o.m.position.x - c.m.position.x) * c.dir < 35 && (o.m.position.x - c.m.position.x) * c.dir > -o.half - c.half - 3);
  }
  /** Where guests step out right now. */
  get gate(): Point | null { return this.stopped > 1 && this.stopped < WAIT - 2 ? DOORS : null; }

  update(dt: number, cam: THREE.Vector3, player: THREE.Vector3): void {
    for (const c of this.cars) {
      const x = c.m.position.x;
      let free = Infinity;
      for (const o of this.cars) if (o !== c && o.dir === c.dir) { const gap = (o.m.position.x - x) * c.dir - c.half - o.half; if (gap > -c.half) free = Math.min(free, gap); }
      // A car from the other lane that is overtaking comes down our lane: stop short of it.
      for (const o of this.cars) if (o.dir !== c.dir && o.to !== 0 && o.m.visible) { const gap = (o.m.position.x - x) * c.dir - c.half - o.half; if (gap > -c.half) free = Math.min(free, gap - 4); }
      let want = c.max * (c.wild ? 1.5 : 1) * Math.min(1, Math.max(0, (free - 2) / 8));
      // Somebody on the road ahead in this lane: slow down and stop a few metres short. Only a step right in front of the car is too late.
      if (!c.wild && Math.abs(player.z - c.z) < 1.9 && player.z > 8.3 && player.z < 14.7) { const gap = (player.x - x) * c.dir - c.half; if (gap > -0.5) want = Math.min(want, c.max * Math.min(1, Math.max(0, (gap - 3) / 10))); }
      // Somebody stands in the lane and does not move: after a moment drive round them through the other lane, if nothing comes the other way.
      if (c !== this.bus && !c.wild) {
        const ahead = (player.x - x) * c.dir - c.half, other = c.dir < 0 ? 13 : 9.95;
        if (c.to === 0) {
          const blocked = c.v < 1.2 && Math.abs(player.z - c.z) < 1.9 && ahead > -0.5 && ahead < 12 && player.z > 8.3 && player.z < 14.7;
          c.stuck = blocked ? c.stuck + dt : 0;
          if (c.stuck > 1.5 && Math.abs(player.z - other) > 1.9 && this.laneClear(c)) { c.to = other - c.base; c.stuck = 0; }
        } else if (!(ahead > -c.half - 3 && ahead < 14 && player.z > 8.3 && player.z < 14.7)) c.to = 0; // passed, or the person left the road
        const dz = c.to - c.off; c.off += Math.sign(dz) * Math.min(Math.abs(dz), 2.2 * dt);
        c.z = c.base + c.off; c.m.position.z = c.z;
        c.m.rotation.y = c.dir * (Math.PI / 2 - Math.atan2(Math.sign(dz) * Math.min(Math.abs(dz) / Math.max(dt, 1e-3), 2.2), Math.max(c.v, 4)));
      }
      if (c === this.bus) {
        const left = x - STOP_X;
        if (this.away > 0) { this.away -= dt; want = 0; c.v = 0; }
        else if (!this.served && left < 30 && left > -1) {
          want = Math.min(want, Math.max(0, left) * 0.7 + 0.25);
          if (left < 0.15) { want = c.v = 0; if ((this.stopped += dt) > WAIT) { this.served = true; this.stopped = 0; } }
        }
        this.open.visible = this.stopped > 0.6 && this.stopped < WAIT - 1; this.shut.visible = !this.open.visible;
      }
      if (c.hold && (c.hold -= dt) > 0) want = 0;
      c.v += Math.max(-9 * dt, Math.min(3 * dt, want - c.v)); // a wild driver (one in ten) neither sees nor slows for anybody
      c.m.position.x += c.dir * c.v * dt;
      if (c.m.position.x * c.dir > 70) { c.m.position.x = -70 * c.dir; if (c !== this.bus) c.wild = Math.random() < 0.1; if (c === this.bus) { this.served = false; this.away = AWAY; } }
      // A car that would fill the picture, or stand between the player and the camera, is not drawn.
      const near = c.half + 1, lo = Math.min(cam.x, player.x) - near, hi = Math.max(cam.x, player.x) + near;
      // Cars melt in and out: at the far ends of the street, and when one would cover the player.
      const hide = (cam.z > c.z - 2 && player.z < c.z && c.m.position.x > lo && c.m.position.x < hi) || (this.away > 0 && c === this.bus);
      const edge = Math.min(1, Math.max(0, (66 - Math.abs(c.m.position.x)) / 14)), want2 = hide ? 0 : edge;
      c.fade = (c.fade ?? 1) + (want2 - (c.fade ?? 1)) * Math.min(1, dt * 6);
      for (const k of c.mats ?? []) { k.opacity = c.fade; k.transparent = c.fade < 0.99; k.depthWrite = c.fade > 0.5; }
      c.m.visible = c.fade > 0.03;
    }
  }
}
