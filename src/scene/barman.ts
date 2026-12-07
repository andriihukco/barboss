import { arrivalOf, boardingOpen, busAt } from '../game/bus';
import { COCKTAILS } from '../game/content';
import { KEEPER, SMOKE, STAFF_DOOR, STOP_SEATS, type Seat } from '../game/layout';
import type { NavGrid, Point } from '../game/logic';
import { counterOf, nextErrand, shouldReturn, type Counter, type Duty, type Errand } from '../game/barman';
import { serverNow } from '../net/clock';
import type { Sim } from './Sim';

const WALK = 1.5, HURRY = 3.2;
/** Where he waits for the bus on the bar's side (under the shelter), and the bench he waits on at the park's stop. */
const STOP_HOME: Point = { x: STOP_SEATS[0].x + 0.9, z: 6.25 }, STOP_PARK: Seat = STOP_SEATS[2];

/** What the barman needs of the crowd: the floor plan and a free seat for his drink. */
export interface Room { nav: NavGrid; freeSeat(): Seat | undefined }

/**
 * Пилип of the first counter (see src/game/barman.ts). Every browser walks its own Пилип; what all of them agree on is who stands
 * behind the counter, since that comes from the players' positions.
 */
export class Barman {
  duty: Duty = 'duty';
  private last: Errand | null = null;
  /** Seconds since he left the counter, and since it was last kept by anybody. */
  private away = 0; private empty = 0;
  private called = false;
  /** On the bus: when it arrives, and at which stop he gets off. */
  private ride: { arrive: number; home: boolean } | null = null;
  /** Waiting for the bus at a stop: home is the bar's side. */
  private waiting: { home: boolean } | null = null;

  constructor(readonly sim: Sim, private room: Room) {}

  /** The HUD's view: null while somebody keeps the counter. */
  counter(taken: boolean): Counter | null { return counterOf(this.duty, taken); }

  /** The bell on the counter: he heads back as soon as he can (from the bus, once it is back). */
  call(): void { if (this.duty !== 'duty') this.called = true; if (this.duty === 'away' && !this.waiting) this.back(); }

  /**
   * A player is on the way to the counter to work: he looks up, nods with a wave and walks out from behind it, so the spot is free by
   * the time they get there. `from` is where they come from.
   */
  handOver(from: Point): void {
    if (this.duty !== 'duty' || this.host) return;
    const s = this.sim; s.stop(); s.yaw = Math.atan2(from.x - s.pos.x, from.z - s.pos.z);
    this.duty = 'away'; this.away = 0; this.empty = 0; this.called = false;
    s.act('wave', 1.4, () => this.next());
  }
  /**
   * A newcomer's welcome while somebody else keeps the counter: he comes over from wherever he is (off the bus too) and stands by their
   * stool on the guest side, facing them, until `release`.
   */
  greet(at: Point, face: Point): void {
    const s = this.sim;
    this.host = true; this.waiting = null; this.ride = null;
    if (this.duty === 'bus' || !s.holder.visible) { s.place(STAFF_DOOR, STAFF_DOOR.yaw); s.holder.visible = true; }
    this.duty = 'away'; s.speed = HURRY;
    s.walk(this.room.nav, at, () => { s.speed = WALK; s.yaw = Math.atan2(face.x - s.pos.x, face.z - s.pos.z); s.act('talk', 9999); });
  }
  /** The welcome is over: back to his own life. */
  release(): void { if (!this.host) return; this.host = false; this.sim.stop(); this.next(); }
  /** Standing with a newcomer during the welcome. */
  get hosting(): boolean { return this.host; }
  private host = false;

  /** Called every frame; `taken` is whether a player stands behind the counter. */
  update(dt: number, taken: boolean): void {
    const s = this.sim;
    if (this.duty === 'duty') { if (taken) this.leave(); return; }
    if (this.host) return;
    this.away += dt; this.empty = taken ? 0 : this.empty + dt;
    if (taken) this.called = false;
    // Somebody stepped behind the counter while he was on the way back: he turns round.
    if (taken && this.duty === 'coming') { this.duty = 'away'; this.away = 0; this.next(); return; }
    const now = serverNow();
    if (this.duty === 'bus' && this.ride && now >= this.ride.arrive) {
      const home = this.ride.home; this.ride = null; this.duty = 'away'; s.holder.visible = true;
      if (home) { s.place(STOP_HOME, 0); this.next(); } else { s.place(STOP_PARK, STOP_PARK.yaw); s.sit(STOP_PARK); this.waiting = { home: false }; }
      return;
    }
    if (this.waiting && boardingOpen(now)) {
      // He gets on: from now on he is inside the bus, which the street draws without passengers.
      const home = !this.waiting.home; this.waiting = null; s.stop(); s.holder.visible = false;
      this.ride = { arrive: arrivalOf(busAt(now).depart), home }; this.duty = 'bus';
      return;
    }
    if (this.duty === 'away' && (!this.waiting || this.waiting.home) && shouldReturn(taken, this.called, this.empty, this.away)) this.back();
  }

  /** Somebody from another browser is already behind the counter: he steps out of their way and walks off on an errand. */
  private leave(): void {
    this.sim.stop(); this.duty = 'away'; this.away = 0; this.empty = 0; this.called = false;
    this.next();
  }
  /** Back behind the counter on foot; at a run when he was called. */
  private back(): void {
    const s = this.sim; this.duty = 'coming'; this.waiting = null; s.speed = this.called ? HURRY : WALK;
    s.walk(this.room.nav, KEEPER, () => { s.speed = WALK; s.stop(); s.place(KEEPER, 0); this.duty = 'duty'; this.called = false; });
  }
  private next(): void {
    if (this.duty !== 'away' || this.host) return;
    const s = this.sim, seat = this.room.freeSeat(), e = (this.last = nextErrand(this.last, Math.random, !!seat));
    s.speed = WALK;
    if (e === 'smoke') s.walk(this.room.nav, { x: SMOKE.x + Math.random() * 1.2 - 0.6, z: SMOKE.z + Math.random() * 0.5 }, () => { s.yaw = 0.5; s.hold('cig'); s.act('smoke', 18 + Math.random() * 8, () => this.next()); });
    else if (e === 'stroll') s.walk(this.room.nav, { x: -8 + Math.random() * 16, z: 6.2 + Math.random() * 1.1 }, () => { s.yaw = Math.random() * 6.28; s.act('idle', 6 + Math.random() * 6, () => this.next()); });
    else if (e === 'drink' && seat) s.walk(this.room.nav, seat, () => {
      s.sit(seat); s.place(seat, seat.yaw); s.hold(COCKTAILS[Math.floor(Math.random() * COCKTAILS.length)]); s.act('drink', 20 + Math.random() * 10, () => this.next());
    });
    else s.walk(this.room.nav, STOP_HOME, () => { s.yaw = 0; this.waiting = { home: true }; s.act('idle', 9999); });
  }
}
