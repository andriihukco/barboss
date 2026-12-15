import type { Kind } from '../scene/vehicles';

const KMH = 1 / 3.6;
/**
 * How a vehicle goes in the open city (in the bar's short street it keeps `top` of scene/vehicles.ts). Top speeds are those of the real thing, in km/h.
 * `up` is the time in seconds in which it gains about two thirds of its speed, `brake` how hard it stops in m/s².
 */
export interface Drive { kmh: number; up: number; brake: number }
export const DRIVES: Record<Kind, Drive> = {
  bicycle: { kmh: 30, up: 0.9, brake: 9 },
  moto: { kmh: 110, up: 1.5, brake: 20 },
  skate: { kmh: 25, up: 0.9, brake: 7 },
  scooter: { kmh: 45, up: 0.8, brake: 11 },
  sled: { kmh: 30, up: 1, brake: 7 },
  snowmobile: { kmh: 90, up: 1.4, brake: 17 },
  snowboard: { kmh: 60, up: 1.4, brake: 11 },
  skis: { kmh: 45, up: 1.2, brake: 9 },
};

/** Cars taken from the side of the street, by their model. */
export const CARS_DRIVE: Record<string, Drive> = {
  'passenger-car': { kmh: 170, up: 2.6, brake: 18 },
  'taxi-cab': { kmh: 150, up: 2.8, brake: 17 },
  'delivery-van': { kmh: 120, up: 3.4, brake: 14 },
};
/** The player's own feet: a run. */
export const ON_FOOT: Drive = { kmh: 14, up: 0.18, brake: 30 };

/** What the speed-up button, the nitro and the flight multiply the speed by; they work together, up to CAP. */
export const DASH = 1.4, NITRO = 2.5, FLY_SPEED = 1.7, CAP = 220 * KMH;
/** Nitro on nitro: the second bottle makes it twice as strong, the third three times, and each lifts the limit. */
export const CAPS = [CAP, CAP, 300 * KMH, 380 * KMH] as const, MOST = CAPS[3];
/** Where the houses ahead are not loaded yet the rider waits for them at this speed. */
export const UNSEEN = 9;
const REVERSE = 3, COAST = 1.1;

export function topSpeed(d: Drive, on: { dash?: boolean; /** How many bottles work, 0 … 3. */ nitro?: number; fly?: boolean } = {}): number {
  return Math.min(CAPS[on.nitro ?? 0], d.kmh * KMH * (on.dash ? DASH : 1) * (on.nitro ? NITRO * on.nitro : 1) * (on.fly ? FLY_SPEED : 1));
}
/** The speed after `dt` seconds. `throttle` is -1 … 1: back first brakes, then rolls backwards slowly. `kick`: a boost pulls harder than the vehicle's own legs or motor. */
export function pace(v: number, throttle: number, top: number, d: Drive, dt: number, kick = false): number {
  if (throttle < 0 && v > 0) return Math.max(0, v - d.brake * -throttle * dt);
  const want = throttle < 0 ? throttle * REVERSE : throttle * top;
  const tau = !throttle ? COAST : v > want ? 0.7 : kick ? Math.min(d.up, 0.55) : d.up;
  const next = v + (want - v) * (1 - Math.exp(-dt / tau));
  return !throttle && Math.abs(next) < 0.05 ? 0 : next;
}
/** The fastest turn in radians a second: tight when slow, a wide arc at speed. */
export const turnRate = (v: number): number => Math.max(0.5, Math.min(2.2, 21 / Math.max(1, Math.abs(v))));

/** The speed-up button: works while it is held, for DASH_S seconds at most. Emptied, it cools down for COOL_S and is full again; let go earlier, it fills slowly. */
export const DASH_S = 4, COOL_S = 8;
export class Dash {
  /** 0 … 1. */
  charge = 1;
  /** Seconds until an emptied one works again; 0 when it is not cooling down. */
  cool = 0;
  on = false;
  /** @returns what just happened, for the sound: it started, or ran out. */
  update(dt: number, held: boolean): 'start' | 'empty' | null {
    const was = this.on;
    if (this.cool > 0) {
      this.on = false; this.cool = Math.max(0, this.cool - dt); this.charge = 1 - this.cool / COOL_S;
      return null;
    }
    // A press at the very bottom would only flicker, so it takes a little charge to start.
    this.on = held && (was || this.charge > 0.12);
    if (!this.on) { this.charge = Math.min(1, this.charge + dt / COOL_S); return null; }
    this.charge = Math.max(0, this.charge - dt / DASH_S);
    if (this.charge > 0) return was ? null : 'start';
    this.on = false; this.cool = COOL_S; return 'empty';
  }
}
