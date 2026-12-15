/** The cars that drive in the city. They live only in this browser, round the rider: out of sight they are put away and new ones come. No picture here, only where everybody is. */
import type { At, Streets } from './cityMap';

/** The paints that drive; keys of scene/cityProps.ts. */
export const DRIVING = ['passenger-car:white', 'taxi-cab', 'passenger-car:blue', 'passenger-car', 'delivery-van'] as const;
export interface Car { id: number; key: string; x: number; z: number; yaw: number; v: number; max: number; len: number; /** The stretch it drives, from node `a` to `b`, `s` metres along it, and the node after that. */ a: number; b: number; s: number; next: number; stuck: number; /** Seconds it drives on whatever is in the way of two who wait for each other. */ pushy: number; /** Seconds it stands after a crash. */ hold: number }
export interface Other extends At { /** Half its length. */ half: number }

/** Cars come and go between these distances from the rider, in metres; at the start some are nearer. */
const COME = 110, FAR = 190, GONE = 240, FIRST = 25, ROOM = 16;
/** Narrower streets are left to people. */
export const TRAFFIC_ROAD = 5;
const PARKED = 9;
/** How far to the right of the middle a car drives: past the parked ones where the street has them. */
export const laneOf = (width: number): number => (width >= PARKED ? (width / 2 - 2.3) / 2 : width / 4);
const turnOf = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class Traffic {
  readonly cars: Car[] = [];
  private ids = 0; private fresh = true;
  constructor(private readonly net: Streets, private readonly count: number, private readonly rnd: () => number = Math.random) {}

  private place(a: number, b: number, s: number): { x: number; z: number; yaw: number; len: number } {
    const p = this.net.node(a), q = this.net.node(b), len = Math.hypot(q.x - p.x, q.z - p.z) || 1, dx = (q.x - p.x) / len, dz = (q.z - p.z) / len, o = laneOf(this.net.width(a, b));
    return { x: p.x + dx * s - dz * o, z: p.z + dz * s + dx * o, yaw: Math.atan2(dx, dz), len };
  }
  /** Where to go at `b`, coming from `a`: mostly straight on, sometimes round a corner, back only where the street ends. */
  private choose(a: number, b: number): number {
    const p = this.net.node(a), q = this.net.node(b), came = Math.atan2(q.x - p.x, q.z - p.z), ways = this.net.exits(b).filter((n) => n !== a && this.net.width(b, n) >= TRAFFIC_ROAD);
    let sum = 0; const w = ways.map((n) => { const r = this.net.node(n), t = Math.abs(turnOf(Math.atan2(r.x - q.x, r.z - q.z) - came)), k = t > 2.4 ? 0.01 : Math.exp(-t * 1.1); sum += k; return k; });
    let r = this.rnd() * sum; for (let i = 0; i < ways.length; i++) if ((r -= w[i]) <= 0) return ways[i];
    return ways.at(-1) ?? a;
  }
  private bring(me: At, ahead: number): void {
    const near = this.net.around(me, FAR, TRAFFIC_ROAD); if (!near.length) return;
    for (let i = 0; i < 4; i++) {
      const e = near[Math.floor(this.rnd() * near.length)], back = this.rnd() < 0.5, a = back ? e.b : e.a, b = back ? e.a : e.b, p = this.net.node(a), q = this.net.node(b), s = this.rnd() * Math.hypot(q.x - p.x, q.z - p.z), at = this.place(a, b, s), d = Math.hypot(at.x - me.x, at.z - me.z);
      if (d > FAR || d < (this.fresh ? FIRST : COME) || this.cars.some((c) => Math.hypot(c.x - at.x, c.z - at.z) < ROOM)) continue;
      // At speed they are wanted in front: behind, the rider would never see them.
      if (ahead > 20 && (at.x - me.x) * Math.sin(this.heading) + (at.z - me.z) * Math.cos(this.heading) < 0) continue;
      const key = DRIVING[this.ids % DRIVING.length], max = (this.net.width(a, b) >= 10 ? 13 : 9) * (0.85 + this.rnd() * 0.3);
      this.cars.push({ id: this.ids++, key, x: at.x, z: at.z, yaw: at.yaw, v: max * 0.7, max, len: key === 'delivery-van' ? 5.5 : 4.6, a, b, s, next: this.choose(a, b), stuck: 0, pushy: 0, hold: 0 });
      return;
    }
  }
  private heading = 0;

  /** `me` is the rider (null `half` when nobody has to brake for them: they fly), `others` what stands in the street. */
  update(dt: number, me: At & { yaw: number; speed: number; half: number | null }, others: readonly Other[] = []): void {
    this.heading = me.yaw;
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i], d = Math.hypot(c.x - me.x, c.z - me.z); if (d > GONE || (c.stuck > 12 && d > 70)) this.cars.splice(i, 1); }
    for (let i = 0; this.cars.length < this.count && i < (this.fresh ? this.count * 3 : 2); i++) this.bring(me, me.speed);
    if (this.cars.length) this.fresh = false;
    for (const c of this.cars) {
      const sin = Math.sin(c.yaw), cos = Math.cos(c.yaw), look = 8 + c.v * 1.6; let free = Infinity;
      const ahead = (x: number, z: number, half: number, wide: number) => { const f = (x - c.x) * sin + (z - c.z) * cos; if (f > 0 && f < look + half && Math.abs((x - c.x) * cos - (z - c.z) * sin) < wide) free = Math.min(free, f - c.len / 2 - half); };
      if (c.pushy <= 0) for (const o of this.cars) if (o !== c) {
        const t = Math.abs(turnOf(o.yaw - c.yaw));
        // The one behind brakes; of two who cross, the later one; who comes towards us has their own lane.
        if (t < 0.7) ahead(o.x, o.z, o.len / 2, 1.6); else if (t < 2.4 && o.id < c.id) ahead(o.x, o.z, o.len / 2, 2.6);
      }
      c.pushy -= dt; const cars = free;
      for (const o of others) ahead(o.x, o.z, o.half, 1.9);
      if (me.half !== null) ahead(me.x, me.z, me.half, 1.8);
      // It rolls on to the point it follows, so that stretch is already spent.
      const here = this.place(c.a, c.b, c.s), spent = Math.hypot(here.x - c.x, here.z - c.z); let want = c.max * Math.max(0, Math.min(1, (free - spent - 1.5) / 9));
      const q = this.net.node(c.b), n = this.net.node(c.next), bend = Math.abs(turnOf(Math.atan2(n.x - q.x, n.z - q.z) - here.yaw)), left = here.len - c.s;
      if (bend > 0.5 && left < 16) want = Math.min(want, 4.5 + left * 0.4);
      if ((c.hold -= dt) > 0) want = 0;
      c.v = Math.max(0, c.v + Math.max(-11 * dt, Math.min(3.5 * dt, want - c.v)));
      c.stuck = c.v < 0.3 ? c.stuck + dt : 0;
      if (c.stuck > 5 && cars < 3 && cars === free) { c.pushy = 3; c.stuck = 0; }
      c.s += c.v * dt;
      for (let k = 0; k < 8; k++) {
        const len = this.place(c.a, c.b, 0).len; if (c.s < len) break;
        c.s -= len; const b = c.next; c.a = c.b; c.b = b; c.next = this.choose(c.a, c.b);
      }
      // The car follows the point on its way a little behind, so it drives corners as an arc.
      const to = this.place(c.a, c.b, c.s), gx = to.x - c.x, gz = to.z - c.z, k = 1 - Math.exp(-dt / 0.3); c.x += gx * k; c.z += gz * k;
      if (c.v > 0.4) c.yaw += turnOf((Math.hypot(gx, gz) > 0.6 ? Math.atan2(gx, gz) : to.yaw) - c.yaw) * (1 - Math.exp(-dt * 7));
    }
  }
  /** The rider ran into one: it stands for a moment. */
  bump(x: number, z: number): void { for (const c of this.cars) if (Math.hypot(c.x - x, c.z - z) < c.len / 2 + 2) { c.v = 0; c.hold = 2.5; } }
}
