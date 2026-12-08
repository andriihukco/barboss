import * as THREE from 'three';
import { COCKTAILS, DRINKS, NPC_NAMES, type Beverage } from '../game/content';
import { DANCE, KEEPER, PHARMACIST, leftEdge, MAX_STAGE, SEATS, SMOKE, STATIONS, STREET_ENDS, keeperAt, type Seat, type Station } from '../game/layout';
import type { NavGrid, Point } from '../game/logic';
import { randomAppearance, seededRandom, type Appearance } from '../models/look';
import type { Pack } from '../models/pack';
import { PETS } from '../models/pets';
import { Barman } from './barman';
import { Sim } from './Sim';
import { BARMAN } from '../models/barman';

/** `id` is the number the server handed out for this order; a serving is paid against it. */
export interface Order { simId: string; name: string; drink: Beverage; id?: string }
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const keeper = (name: string, over: Partial<Appearance>): Appearance => ({ ...randomAppearance(seededRandom(3), name, 'male'), outfit: 'trucker', outer: '', hair: 'commuter', hat: '', glasses: '', beard: 'van-cruiser', topColor: '', hairColor: '#3a2a20', ...over });
/** The pharmacist wears a white coat over a shirt. She is not a guest and not a keeper, so she stays out of the crowd's lists. */
const PHARMACIST_LOOK = keeper('Аптекарка', { gender: 'female', outfit: 'barista', hair: 'suburban-mom', beard: '', outer: 'coat', outerColor: '#f4f6f4' });
const KEEPERS = [BARMAN, keeper('Мирон', { beard: 'metalhead', hairColor: '#5a3a22' }), keeper('Ганна', { gender: 'female', outfit: 'barista', hair: 'suburban-mom', beard: '' }), keeper('Іван', { beard: '', hairColor: '#b8b2a8' })];
/** Machines the computer guests play; one the admin deleted is hidden (stage 99). */
const machines = () => STATIONS.filter((s) => s.stage < 99 && ['catch', 'snake', 'pinball'].includes(s.actions[0][0]));

/** Computer guests: they come in, order, drink, chat, play, dance, smoke and leave. Real players replace them. */
export class Crowd {
  readonly sims = new Map<string, Sim>();
  readonly orders: (Order & { wait: number })[] = [];
  /** A guest ordered: the engine asks the server for the order's number. */
  onOrder: (o: Order) => void = () => undefined;
  private claimed = new Map<string, Seat>();
  private spawnIn = 0;
  private n = 0;
  readonly keepers: Sim[] = [];
  /** Stands behind the pharmacy counter all day, visible through the street window. */
  readonly pharmacist: Sim;
  stage = 0;
  /** How many computer guests there should be. */
  /** How many guests the room keeps: none unless a test asks for them. */
  size = 0;
  /** A player stands behind the first counter (this one or another); Пилип then goes off duty. Set by the engine every frame. */
  counterTaken = false;
  /** Пилип is making a player's order: guests' orders wait. */
  preparing = false;
  /** Пилип, who keeps the first counter: keepers[0]. */
  readonly barman: Barman;

  constructor(private scene: THREE.Scene, private pack: Pack, public nav: NavGrid, private taken: () => (Seat | null)[]) {
    KEEPERS.forEach((look, i) => { const s = new Sim(pack, look, `keeper${i}`); s.place(i ? keeperAt(i) : KEEPER, 0); s.holder.visible = i === 0; this.keepers.push(s); this.add(s); });
    this.barman = new Barman(this.keepers[0], this);
    this.pharmacist = new Sim(pack, PHARMACIST_LOOK, 'pharmacist'); this.pharmacist.place(PHARMACIST, PHARMACIST.yaw); scene.add(this.pharmacist.holder);
    for (let i = 0; i < this.size - 1; i++) this.spawn(true);
  }
  private add(s: Sim) { this.scene.add(s.holder); this.sims.set(s.id, s); }
  /** Where newcomers appear right now, if not at the end of the street. */
  gate: () => Point | null = () => null;
  /** Guests come and go at once (tests). */
  rush = false;
  get guests() { return this.sims.size - KEEPERS.length; }
  isKeeper(id: string) { return id.startsWith('keeper'); }

  setStage(stage: number, nav: NavGrid): void {
    this.stage = stage; this.nav = nav;
    this.keepers.forEach((k, i) => { if (i) k.holder.visible = i <= stage && i <= MAX_STAGE; });
    for (const s of this.sims.values()) if (s.seat && s.seat.stage > stage) this.leave(s);
  }
  /** Somebody sits here or is on the way. */
  occupied(seat: Seat): boolean { return [...this.taken(), ...[...this.sims.values()].map((s) => s.seat), ...this.claimed.values()].includes(seat); }
  freeSeat(kind?: Seat['kind']): Seat | undefined {
    const used = new Set<Seat | null>([...this.taken(), ...[...this.sims.values()].map((s) => s.seat), ...this.claimed.values()]);
    return pick(SEATS.filter((s) => s.stage <= this.stage && !used.has(s) && (!kind || s.kind === kind)));
  }
  private spawn(seated = false): void {
    const a = randomAppearance(seededRandom(++this.n * 7919 + 13)), used = [...this.sims.values()].map((s) => s.appearance.name);
    a.name = pick(NPC_NAMES[a.gender].filter((x) => !used.includes(x))) ?? pick(NPC_NAMES[a.gender]);
    if (this.n % 5 === 2) a.pet = PETS[1 + (this.n % (PETS.length - 1))][0];
    const sim = new Sim(this.pack, a, `npc${this.n}`);
    this.add(sim); sim.place(this.gate() ?? pick(STREET_ENDS), 0);
    const seat = this.freeSeat();
    if (!seat) return this.mingle(sim, seated);
    this.claimed.set(sim.id, seat);
    const settle = () => { this.claimed.delete(sim.id); sim.sit(seat); if (seated) sim.place(seat, seat.yaw); sim.act('idle', 2 + Math.random() * 14, () => this.order(sim)); };
    if (seated) settle(); else sim.walk(this.nav, seat, settle);
  }
  /** No free seat: stand among the others and chat. */
  private mingle(sim: Sim, now = false): void {
    const l = leftEdge(this.stage) + 1, at = this.nav.path(sim.pos, { x: l + Math.random() * (6 - l), z: -1.2 + Math.random() * 5.5 }).at(-1) ?? DANCE, stay = () => { sim.yaw = Math.random() * 6.28; sim.act('talk', 10 + Math.random() * 14, () => (this.freeSeat() ? this.leave(sim) : this.mingle(sim))); };
    if (now) { sim.place(at); stay(); } else sim.walk(this.nav, at, stay);
  }
  private order(sim: Sim): void {
    // Half the orders are cocktails, the rest anything else the bar serves.
    const drink = pick(Math.random() < 0.5 ? COCKTAILS : DRINKS);
    const o = { simId: sim.id, name: sim.appearance.name, drink, wait: 0 };
    this.orders.push(o); this.onOrder(o);
  }
  serve(order: Order): void {
    const i = this.orders.findIndex((o) => o.simId === order.simId), sim = this.sims.get(order.simId);
    if (i < 0 || !sim) return;
    this.orders.splice(i, 1);
    sim.hold(order.drink);
    sim.act('drink', 16 + Math.random() * 10, () => this.next(sim));
  }
  private next(sim: Sim): void {
    const r = Math.random(), m = pick(machines()) as Station | undefined;
    if (r < 0.25) this.order(sim);
    else if (r < 0.42) sim.act('talk', 6, () => this.order(sim));
    else if (r < 0.58) this.dance(sim);
    else if (m && r < 0.72 && ![...this.sims.values()].some((s) => Math.hypot(s.pos.x - m.spot.x, s.pos.z - m.spot.z) < 0.6)) sim.walk(this.nav, m.spot, () => { sim.yaw = m.spot.yaw; sim.act('play', 20, () => this.leave(sim)); });
    else if (r < 0.85) sim.walk(this.nav, { x: SMOKE.x + Math.random() * 1.6 - 0.8, z: SMOKE.z + Math.random() * 0.6 }, () => { sim.yaw = 0.5; sim.hold('cig'); sim.act('smoke', 14, () => this.leave(sim)); });
    else this.leave(sim);
  }
  private dance(sim: Sim, seconds = 18): void { sim.walk(this.nav, { x: DANCE.x + Math.random() * 2 - 1.2, z: DANCE.z + Math.random() * 2 - 1 }, () => { sim.yaw = Math.PI / 2 + Math.random() - 0.5; sim.act('dance', seconds, () => this.leave(sim)); }); }
  /** Some free guests come to dance while somebody sings. */
  gather(): void { let n = 3; for (const s of this.sims.values()) if (n && !this.isKeeper(s.id) && s.seat && !this.orders.some((o) => o.simId === s.id) && Math.random() < 0.6) { n--; this.dance(s, 45); } }
  /** Somebody sings into the microphone: those who are free turn to the singer, and a loud voice makes the hall cheer. */
  listen(level: number, at: Point): void {
    for (const s of this.sims.values()) {
      if (this.isKeeper(s.id) || s.pos.z > 5 || s.moving || s.busy || s.animator.pose === 'drink') continue;
      if (Math.hypot(s.pos.x - at.x, s.pos.z - at.z) < 9) s.yaw = Math.atan2(at.x - s.pos.x, at.z - s.pos.z);
    }
    if (level > 0.6 && Math.random() < 0.35) this.cheer();
  }
  cheer(): void { for (const s of this.sims.values()) if (!this.isKeeper(s.id) && s.pos.z < 5 && !s.moving && s.animator.pose !== 'drink') s.animator.pose = 'cheer'; setTimeout(() => { for (const s of this.sims.values()) if (s.animator.pose === 'cheer') s.animator.pose = 'idle'; }, 3500); }
  private leave(sim: Sim): void { const i = this.orders.findIndex((o) => o.simId === sim.id); if (i >= 0) this.orders.splice(i, 1); sim.walk(this.nav, pick(STREET_ENDS), () => this.remove(sim)); }
  private remove(sim: Sim): void { const i = this.orders.findIndex((o) => o.simId === sim.id); if (i >= 0) this.orders.splice(i, 1); this.sims.delete(sim.id); this.claimed.delete(sim.id); sim.dispose(); }

  update(dt: number, cam: THREE.Vector3): void {
    for (const s of this.sims.values()) s.update(dt, s.pos.distanceTo(cam));
    this.pharmacist.update(dt, this.pharmacist.pos.distanceTo(cam));
    if (this.gate()) this.spawnIn = Math.min(this.spawnIn, 1.5);
    if ((this.spawnIn -= dt) < 0) {
      this.spawnIn = this.rush ? 0.08 : 8;
      if (this.guests < this.size) this.spawn(this.rush);
      else if (this.guests > this.size + (this.rush ? 0 : 1)) { const s = [...this.sims.values()].find((x) => !this.isKeeper(x.id) && (x.seat || this.rush)); if (s && this.rush) this.remove(s); else if (s) this.leave(s); }
    }
    for (const o of this.orders) o.wait += dt;
    this.barman.update(dt, this.counterTaken);
    const o = this.orders[0], k = this.keepers[0];
    if (this.barman.duty === 'duty' && !this.counterTaken && !this.preparing && o && o.wait > 12 && !k.busy) k.act('mix', 4, () => this.serve(o));
  }
}
