import * as THREE from 'three';
import type { Point } from '../game/logic';
import type { Pack } from '../models/pack';
import { FAR, ROAD, stopLine } from '../game/layout';
import type { Signal } from '../game/lights';
import { BUS_DWELL_MS, BUS_STOP_NAMES, boardingOpen, busAt, doorsOpen } from '../game/bus';
import { streetMaterial } from './build';

/**
 * Two stops face each other across the road. Where the middle of each bus stands, and where its doors open onto the pavement.
 * The near lane's bus drives left and stops at the bar's pavement; the far lane's bus drives right and stops at the park, its nose short of
 * the zebra. When they come and go is the timetable's business (`game/bus`); here they only drive.
 */
export const STOPS: { x: number; doors: Point; dir: 1 | -1; name: string }[] = [
  { x: -7.2, doors: { x: -6, z: 7.9 }, dir: -1, name: BUS_STOP_NAMES[0] },
  { x: 1.7, doors: { x: 0.5, z: 15.2 + FAR }, dir: 1, name: BUS_STOP_NAMES[1] },
];
/** Seconds before its arrival that a bus turns into the street: enough to come down it and wait out a red light on the way. */
const LEAD = 24;
/** One bus: its two bodies (doors open and shut), the invisible box that is clicked to get on, and where it is in its round:
 * off the street, coming to the stop, standing at it, or leaving. */
interface Bus { car: Car; open: THREE.Object3D; shut: THREE.Object3D; pick: THREE.Mesh; stop: number; state: 'away' | 'coming' | 'standing' | 'leaving'; /** The arrival it is serving (server ms). */ trip: number }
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
  private buses: Bus[] = [];
  /** The bus a passenger is on, if any. */
  private carried = -1;

  constructor(private pack: Pack, private root: THREE.Object3D) {
    this.add('taxi-cab', -1, 12, 2.35, 10); this.add('passenger-car', 1, 11, 2.35, -30); this.add('delivery-van', 1, 9, 2.82, 12);
    STOPS.forEach((st, i) => {
      const open = new THREE.Mesh(pavementDoors(pack), streetMaterial.clone()), shut = this.mesh('apron-bus'), g = new THREE.Group(), pick = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3, 13), new THREE.MeshBasicMaterial({ visible: false }));
      g.add(open, shut); pick.position.y = 1.6; pick.userData.bus = i; g.add(pick);
      open.visible = false;
      this.buses.push({ car: this.join(g, st.dir, 10, 6.6, -st.dir * 110), open, shut, pick, stop: i, state: 'away', trip: 0 });
      this.buses[i].car.m.position.x = -st.dir * 110; // waits out of the street, behind the point where other cars come round
    });
  }
  /** The boxes to click on a bus. */
  get picks(): THREE.Object3D[] { return this.buses.map((b) => b.pick); }
  private busOf(c: Car): Bus | undefined { return this.buses.find((b) => b.car === c); }
  private mesh(key: string) { return new THREE.Mesh(this.pack.asset(key), streetMaterial.clone()); }
  private add(key: string, dir: 1 | -1, max: number, half: number, x: number) { return this.join(this.mesh(key), dir, max, half, x); }
  private join(m: THREE.Object3D, dir: 1 | -1, max: number, half: number, x: number): Car {
    const z = dir < 0 ? ROAD.laneN : ROAD.laneS, c: Car = { m, z, base: z, off: 0, to: 0, stuck: 0, dir, v: max, max, half };
    c.mats = []; m.traverse((o) => { const k = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined; if (k) c.mats!.push(k); }); c.fade = 1;
    m.position.set(x, -0.1, c.z); m.rotation.y = (dir * Math.PI) / 2; this.root.add(m); this.cars.push(c);
    return c;
  }
  /** A moving vehicle that is running somebody over, if any. The car stops for a few seconds afterwards. */
  /** Cars close to a point, for the sound of the street: an id, the distance, which side they are on, and whether it is a bus. */
  near(p: THREE.Vector3, within: number): { id: number; d: number; side: number; big: boolean }[] {
    const out: { id: number; d: number; side: number; big: boolean }[] = [];
    this.cars.forEach((c, id) => { if (!c.m.visible) return; const dx = c.m.position.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); if (d < within) out.push({ id, d, side: Math.max(-1, Math.min(1, dx / 12)), big: !!this.busOf(c) }); });
    return out;
  }
  hit(p: THREE.Vector3): { dir: 1 | -1; v: number } | null {
    for (const c of this.cars) {
      const bus = this.busOf(c);
      if (bus && bus.state === 'away') continue;
      if (c.wild && c.v > 0.7 && Math.abs(p.z - c.z) < (bus ? 1.5 : 1.15) && Math.abs(p.x - c.m.position.x) < c.half + 0.2) { const r = { dir: c.dir, v: c.v }; c.hold = 5; return r; }
    }
    return null;
  }
  /** A car that keeps its lane and is not a wild driver: nobody walks through it. */
  overlaps(p: THREE.Vector3): boolean {
    for (const c of this.cars) if (!c.wild && c.m.visible && this.busOf(c)?.state !== 'away' && Math.abs(p.z - c.z) < (this.busOf(c) ? 1.4 : 1.05) && Math.abs(p.x - c.m.position.x) < c.half + 0.15) return true;
    return false;
  }
  /** Test trigger: a wild car comes down the player's lane. */
  strike(p: THREE.Vector3): void {
    const c = this.cars.find((o) => !this.busOf(o) && (o.dir < 0) === (p.z < ROAD.mid)) ?? this.cars[0];
    c.wild = true; c.hold = 0; c.m.position.x = p.x - c.dir * 16; c.v = c.max * 1.5;
  }
  /** Nobody comes down the other lane for the next 35 metres, so a car may pull out round an obstacle. */
  private laneClear(c: Car): boolean {
    return !this.cars.some((o) => o.dir !== c.dir && o.m.visible && this.busOf(o)?.state !== 'away' && (o.m.position.x - c.m.position.x) * c.dir < 35 && (o.m.position.x - c.m.position.x) * c.dir > -o.half - c.half - 3);
  }
  /**
   * A bus on its way to its stop, or standing at it, keeps the stop clear: a car behind the stop waits short of it, and a car already in it
   * (or ahead of the bus) drives on through it, even past a light, rather than stand where the bus must stop. Returns where the stop begins
   * for this car (metres along its way) and whether the car is in it.
   */
  private stopZone(c: Car): { start: number; inside: boolean } | null {
    if (this.busOf(c)) return null;
    for (const b of this.buses) {
      if (b.car.dir !== c.dir || (b.state !== 'coming' && b.state !== 'standing')) continue;
      const u = c.m.position.x * c.dir, stop = STOPS[b.stop].x * c.dir, start = stop - b.car.half - 1, end = stop + b.car.half;
      if (u - c.half > end) continue; // past it
      if (b.state === 'coming' && u > b.car.m.position.x * c.dir) return { start, inside: true }; // the bus is behind: keep ahead of it
      return { start, inside: u + c.half >= start };
    }
    return null;
  }
  /** The server's clock as the street last saw it. */
  private now = 0;
  /** Where guests step out right now. */
  get gate(): Point | null { return this.buses[0].state === 'standing' && doorsOpen(this.now) ? STOPS[0].doors : null; }
  /** The stop whose bus stands there with its doors open and boarding not over, so somebody can get on. */
  boardable(stop: number): boolean { const b = this.buses[stop]; return !!b && b.state === 'standing' && boardingOpen(this.now) && this.carried < 0; }
  /** A passenger gets on. The bus still leaves on time. */
  board(stop: number): void { this.carried = stop; }
  /** The passenger stepped off again before the doors shut. */
  alight(): void { this.carried = -1; }
  /** Where the bus with the passenger is, for the camera. */
  get carriedAt(): THREE.Vector3 | null { return this.carried < 0 ? null : this.buses[this.carried].car.m.position; }
  /** The passenger gets off at `stop`: its bus is just standing there with the doors open. */
  arrive(stop: number): void {
    this.carried = -1;
    this.park(this.buses[stop], busAt(this.now).arrive);
  }
  /** Puts a bus at its stop at once: on arrival from a ride (the player saw the cabin, not the street) or on a page opened mid-stop. */
  private park(b: Bus, trip: number): void { b.state = 'standing'; b.trip = trip; b.car.v = 0; b.car.m.position.x = STOPS[b.stop].x; b.car.fade = 1; }
  /** What the timetable says each bus should be doing now. The street's own rules (lights, the car ahead) only decide how it drives there. */
  private schedule(): void {
    const t = busAt(this.now);
    for (const b of this.buses) {
      const dir = STOPS[b.stop].dir;
      if (t.at === 'stop' && b.trip !== t.arrive && (b.state === 'away' || (b.state === 'leaving' && !b.car.m.visible))) this.park(b, t.arrive); // opened mid-stop, or the bus fell a whole trip behind
      else if (t.at === 'road' && b.state === 'away' && b.trip !== t.arrive && t.arrive - this.now < LEAD * 1000) {
        // Turn into the street, unless a car has just come in at the same place.
        if (this.cars.some((o) => o !== b.car && o.dir === dir && Math.abs(o.m.position.x + 70 * dir) < 12)) continue;
        b.state = 'coming'; b.trip = t.arrive; b.car.m.position.x = -70 * dir; b.car.v = b.car.max;
      } else if (b.state === 'standing' && this.now >= b.trip + BUS_DWELL_MS) b.state = 'leaving';
      else if (b.state === 'coming' && this.now >= t.depart && t.arrive !== b.trip) b.state = 'leaving'; // so late its time is gone: it does not stop
    }
  }
  /** Both buses are back on their rounds with nobody aboard. */
  get riding(): boolean { return this.carried >= 0; }


  update(dt: number, cam: THREE.Vector3, player: THREE.Vector3, sig: Signal = { walk: 'green', cars: 'green', at: 0 }, now = Date.now()): void {
    this.now = now; this.schedule();
    for (const c of this.cars) {
      const x = c.m.position.x;
      let free = Infinity;
      for (const o of this.cars) if (o !== c && o.dir === c.dir) { const gap = (o.m.position.x - x) * c.dir - c.half - o.half; if (gap > -c.half) free = Math.min(free, gap); }
      // A car from the other lane that is overtaking comes down our lane: stop short of it.
      for (const o of this.cars) if (o.dir !== c.dir && o.to !== 0 && o.m.visible) { const gap = (o.m.position.x - x) * c.dir - c.half - o.half; if (gap > -c.half) free = Math.min(free, gap - 4); }
      const zone = this.stopZone(c);
      if (zone && !zone.inside) free = Math.min(free, zone.start - x * c.dir - c.half);
      let want = c.max * (c.wild ? 1.5 : 1) * Math.min(1, Math.max(0, (free - 2) / 8));
      // Somebody on the road ahead in this lane: slow down and stop a few metres short. Only a step right in front of the car is too late.
      if (!c.wild && Math.abs(player.z - c.z) < 1.9 && player.z > ROAD.z0 - 0.1 && player.z < ROAD.z1 + 0.1) { const gap = (player.x - x) * c.dir - c.half; if (gap > -0.5) want = Math.min(want, c.max * Math.min(1, Math.max(0, (gap - 3) / 10))); }
      // The light at the zebra: red stops everybody short of the line, amber only those who still can. A wild driver ignores it, and a car already across the line goes on.
      if (!c.wild && sig.cars !== 'green' && !zone?.inside) {
        const dist = (stopLine(c.dir) - (x + c.dir * c.half)) * c.dir;
        if ((sig.cars === 'red' ? dist > -0.3 : dist > 6) && dist < 45) want = Math.min(want, c.max * Math.min(1, Math.max(0, (dist - 0.8) / 12)));
      }
      // Somebody stands in the lane and does not move: after a moment drive round them through the other lane, if nothing comes the other way.
      if (!c.wild && !['standing', 'away'].includes(this.busOf(c)?.state ?? '')) {
        const ahead = (player.x - x) * c.dir - c.half, other = c.dir < 0 ? ROAD.laneS : ROAD.laneN;
        if (c.to === 0) {
          const blocked = c.v < 1.2 && Math.abs(player.z - c.z) < 1.9 && ahead > -0.5 && ahead < 12 && player.z > ROAD.z0 - 0.1 && player.z < ROAD.z1 + 0.1;
          c.stuck = blocked ? c.stuck + dt : 0;
          if (c.stuck > 1.5 && Math.abs(player.z - other) > 1.9 && this.laneClear(c)) { c.to = other - c.base; c.stuck = 0; }
        } else if (!(ahead > -c.half - 3 && ahead < 14 && player.z > ROAD.z0 - 0.1 && player.z < ROAD.z1 + 0.1)) c.to = 0; // passed, or the person left the road
        const dz = c.to - c.off; c.off += Math.sign(dz) * Math.min(Math.abs(dz), 2.2 * dt);
        c.z = c.base + c.off; c.m.position.z = c.z;
        c.m.rotation.y = c.dir * (Math.PI / 2 - Math.atan2(Math.sign(dz) * Math.min(Math.abs(dz) / Math.max(dt, 1e-3), 2.2), Math.max(c.v, 4)));
      }
      const bus = this.busOf(c);
      if (bus) {
        const left = (STOPS[bus.stop].x - x) * c.dir;
        if (bus.state === 'away' || bus.state === 'standing') { want = 0; c.v = 0; }
        else if (bus.state === 'coming' && left < 30) {
          want = Math.min(want, Math.max(0, left) * 0.7 + 0.25);
          if (left < 0.15) { want = c.v = 0; bus.state = 'standing'; }
        }
        bus.open.visible = bus.state === 'standing' && doorsOpen(this.now) && this.now >= bus.trip; bus.shut.visible = !bus.open.visible;
      }
      if (c.hold && (c.hold -= dt) > 0) want = 0;
      c.v += Math.max(-9 * dt, Math.min(3 * dt, want - c.v)); // a wild driver (one in ten) neither sees nor slows for anybody
      c.m.position.x += c.dir * c.v * dt;
      // Back to the start of the street, but not onto the back of somebody who has just come in.
      if (c.m.position.x * c.dir > 70 && !bus && this.cars.some((o) => o !== c && o.dir === c.dir && (o.m.position.x + 70 * c.dir) * c.dir > -9.5 && (o.m.position.x + 70 * c.dir) * c.dir < 18)) { c.m.position.x = 70.5 * c.dir; c.v = 0; }
      else if (c.m.position.x * c.dir > 70) { c.m.position.x = (bus ? -110 : -70) * c.dir; if (!bus) c.wild = Math.random() < 0.1; else { bus.state = 'away'; c.v = 0; } }
      // A car that would fill the picture, or stand between the player and the camera, is not drawn.
      const near = c.half + 1, lo = Math.min(cam.x, player.x) - near, hi = Math.max(cam.x, player.x) + near;
      // Cars vanish at the far ends of the street (out of sight in the fog) and when one would cover the player. No blending: a half-drawn car over the pavement looked like a ghost and cost a transparent pass.
      const hide = (cam.z > c.z - 2 && player.z < c.z && c.m.position.x > lo && c.m.position.x < hi) || bus?.state === 'away';
      const edge = Math.min(1, Math.max(0, (66 - Math.abs(c.m.position.x)) / 14)), want2 = hide ? 0 : edge;
      c.fade = want2 > 0.35 ? 1 : 0;
      c.m.visible = c.fade > 0;
    }
  }
}
