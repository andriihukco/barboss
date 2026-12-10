/** What happens inside one raid: bodies, shots, monsters, loot, the storm and the exit. The browser only asks; every number here is the server's. */
import type { Point } from '../src/game/logic';
import { allMonsters, stepMonster, type Body, type Monster } from '../src/game/raid/monsters';
import { allLoot, lootById, type Loot } from '../src/game/raid/loot';
import type { RaidFeedMsg } from '../src/game/raid/net';
import { onExit, raidBlocked, stormHit } from '../src/game/raid/arena';
import { newMind, think, type BotMind } from '../src/game/raid/bots';
import { randomAppearance } from '../src/models/look';
import { NO_GEAR, armorTaken, pistolDamage, pistolMag, reloadTime, type RaidGear } from '../src/game/raid/bench';
import { BOMB, BOT, CRATE, ITEMS, MEDKIT, MONSTERS, PLAYER, RAID, WEAPONS, type Weapon, type ItemKind, type WeaponId } from '../src/game/raid/rules';
import { blast, fire, ray, type Target } from '../src/game/raid/shoot';
import type { Member } from './halls';
import type { RaidRun } from './raid';

/** A raid pays only for a body that stayed this long: the exit is a short walk from every start. */
export const MIN_STAY = 60_000;
/** How long a fallen body is shown before it is sent back to the bar. */
const FALL = 2500;
/** Monsters further than this from every living body stand still (and cost nothing). */
const ACTIVE = 22;
/** The most a body can carry of each. */
const CAP = { reserve: 60, medkits: 3, bombs: 3 } as const;

export interface Seat {
  m: Member; hp: number; alive: boolean; weapon: WeaponId; has: Record<WeaponId, boolean>; mag: Record<WeaponId, number>; reserve: number;
  medkits: number; bombs: number; scrap: number; kills: number;
  /** Which team of the raid, and who dropped this body last (a body's id, '' for a monster, the storm or nobody). */
  team: number; by: string;
  /** When the next shot is allowed, when a reload ends (0 when none), when a medkit finishes and where it began, how long the body has stood on the exit. */
  next: number; reloadUntil: number; healUntil: number; healAt: Point | null; exitMs: number;
  fell: number; leaving: boolean;
  /** A bot's mind; none for a player. */
  mind?: BotMind;
  /** The levels of the workbench this body brought (none until the database has answered). */
  gear: RaidGear;
}
const NAMES = ['Ярема', 'Гриць', 'Оксен', 'Мирон', 'Зоряна', 'Левко', 'Тарас', 'Орися', 'Влас', 'Соломія', 'Данько', 'Ліна'];
export interface Hooks {
  rnd: () => number;
  /** Pays the exit reward; answers with the amount (0 when refused). */
  pay: (uid: string) => Promise<number>;
  send: (m: Member, what: object) => void;
  /** Keeps the scrap of a body that got out. */
  bank: (uid: string, scrap: number) => Promise<unknown>;
  /** Counts something a player did (for the achievements). */
  act: (uid: string, kind: string) => void;
  /** Everybody in the raid's hall. */
  all: () => Member[];
  /** Sends a body back to the bar. */
  end: (m: Member, why: 'exit' | 'dead', extra?: object) => void;
}
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);
const r2 = (v: number): number => Math.round(v * 100) / 100;

export class RaidGame {
  readonly seats = new Map<string, Seat>();
  readonly monsters = new Map<string, Monster>();
  readonly taken = new Set<string>();
  private bombs: { x: number; z: number; at: number; by: string }[] = [];
  /** What fallen bodies left: id, where, what. */
  readonly piles = new Map<string, { x: number; z: number; ammo: number; medkits: number; bombs: number; scrap: number; shotgun: boolean }>();
  private pileN = 0;
  /** Everything the seed puts on the floor, once; what is taken is in `taken`. */
  private readonly floor: Loot[];
  private botN = 0;

  constructor(readonly run: RaidRun, private hooks: Hooks) { this.floor = allLoot(run.seed); for (const m of allMonsters(run.seed)) this.monsters.set(m.id, m); }

  /** A body in the raid begins with a full pistol and one spare magazine. */
  add(m: Member): void {
    this.seats.set(m.id, { m, hp: PLAYER.hp, alive: true, weapon: 'pistol', has: { pistol: true, shotgun: false }, mag: { pistol: WEAPONS.pistol.mag, shotgun: 0 }, reserve: WEAPONS.pistol.mag, medkits: 0, bombs: 0, scrap: 0, kills: 0, team: m.raid?.team ?? 0, by: '', gear: NO_GEAR, next: 0, reloadUntil: 0, healUntil: 0, healAt: null, exitMs: 0, fell: 0, leaving: false });
    this.snapshot(this.seats.get(m.id)!);
  }
  /** A body with no player: it plays by the same rules, and is shown to the people in the raid as one of them (see `announce`). */
  addBot(team: number, at: Point): void {
    const n = this.botN++, look = randomAppearance(this.hooks.rnd, `Бот ${NAMES[n % NAMES.length]}`);
    const m = { id: `bot${n}`, uid: '', card: { nick: look.name, aura: 0, owned: [] }, look, last: null, hall: this.run.hall, send: () => undefined, budget: 0, at: 0, raid: { run: this.run.n, last: { x: at.x, z: at.z, at: 0 }, bad: 0, start: at, team } } as unknown as Member;
    this.add(m);
    this.seats.get(m.id)!.mind = newMind(at);
  }
  /** Tells everybody in the hall about the bots that are in it. */
  announce(): void {
    const people = this.hooks.all().length;
    for (const s of this.seats.values()) if (s.mind) for (const o of this.hooks.all()) { o.send(JSON.stringify({ t: 'in', id: s.m.id, a: s.m.look, people })); o.send(this.move(s)); }
  }
  private move(s: Seat, yaw = 0): string { const p = this.pos(s); return JSON.stringify({ t: 's', id: s.m.id, x: r2(p.x), z: r2(p.z), tx: r2(p.x), tz: r2(p.z), yaw: r2(yaw), h: 1, floor: 'maze', pose: 'walk', held: '' }); }
  /** A bot is gone (it fell or went out by the exit): the people in the raid see it leave. */
  private gone(s: Seat): void {
    s.leaving = true; this.seats.delete(s.m.id);
    const text = JSON.stringify({ t: 'out', id: s.m.id, people: this.hooks.all().length });
    for (const o of this.hooks.all()) o.send(text);
  }
  remove(m: Member): void { this.seats.delete(m.id); }
  /** The weapon as this body has it: the workbench's levels change the pistol's damage and magazine and every reload. */
  private wep(s: Seat): Weapon {
    const w = WEAPONS[s.weapon];
    return { ...w, ...(w.id === 'pistol' ? { damage: w.damage + pistolDamage(s.gear.pistol), mag: w.mag + pistolMag(s.gear.pistol) } : {}), reload: w.reload * reloadTime(s.gear.reload) };
  }
  /** The levels this body brought arrive a moment after the raid starts. */
  setGear(m: Member, gear: RaidGear): void {
    const s = this.seats.get(m.id);
    if (!s) return;
    const had = pistolMag(s.gear.pistol);
    s.gear = gear;
    if (s.mag.pistol === WEAPONS.pistol.mag + had) s.mag.pistol = WEAPONS.pistol.mag + pistolMag(gear.pistol);
    this.snapshot(s);
  }
  private pos(s: Seat): Point { return s.m.raid?.last ?? s.m.raid?.start ?? this.run.spawn; }
  private seat(m: Member): Seat | null { const s = this.seats.get(m.id); return s?.alive && !s.leaving ? s : null; }
  private settle(s: Seat, now: number): void {
    if (!s.reloadUntil || now < s.reloadUntil) return;
    const w = this.wep(s), take = Math.min(w.mag - s.mag[s.weapon], s.reserve);
    s.mag[s.weapon] += take; s.reserve -= take; s.reloadUntil = 0;
  }

  fire(m: Member, yaw: unknown, now: number): void {
    const s = this.seat(m);
    if (!s || typeof yaw !== 'number' || !Number.isFinite(yaw)) return;
    this.settle(s, now);
    const w = this.wep(s);
    if (now < s.next || s.reloadUntil) return;
    if (s.mag[s.weapon] <= 0) return void this.reload(m, now);
    s.next = now + 1000 / w.rate; s.mag[s.weapon]--; s.healUntil = 0;
    const from = this.pos(s), res = fire(this.run.seed, w, from, yaw, this.targets(s), this.hooks.rnd);
    const text = JSON.stringify({ t: 'rs', id: m.id, w: w.id, x: r2(from.x), z: r2(from.z), ends: res.ends.map((e) => ({ x: r2(e.x), z: r2(e.z) })) });
    for (const o of this.hooks.all()) o.send(text);
    for (const [id, dmg] of res.damage) this.strike(s, id, dmg, now, w.id);
    this.snapshot(s);
  }
  /** What a shot of `by` can hit: every monster, and every living body of another team (never its own). */
  private targets(by?: Seat): Target[] {
    const out: Target[] = [...this.monsters.values()].map((q) => ({ id: q.id, x: q.x, z: q.z, r: MONSTERS[q.kind].radius }));
    for (const o of this.seats.values()) if (o.alive && !o.leaving && o !== by && (!by || o.team !== by.team)) out.push({ id: `p:${o.m.id}`, ...this.pos(o), r: PLAYER.radius });
    return out;
  }
  /** Damage from a shot or a blast to whatever `id` names: a body (`p:`) or a monster. */
  private strike(by: Seat | null, id: string, dmg: number, now: number, how: RaidFeedMsg['by']): void {
    if (!id.startsWith('p:')) return this.hit(by, id, dmg);
    const o = this.seats.get(id.slice(2));
    if (o) this.hurt(o, dmg, now, by, how);
  }
  /** Damage to a monster; a kill gives its scrap to whoever did it. */
  private hit(by: Seat | null, id: string, dmg: number): void {
    const q = this.monsters.get(id);
    if (!q) return;
    q.hp -= dmg;
    if (q.hp > 0) return;
    this.monsters.delete(id);
    if (by) { by.kills++; by.scrap += MONSTERS[q.kind].scrap; }
  }
  reload(m: Member, now: number): void {
    const s = this.seat(m);
    if (!s) return;
    this.settle(s, now);
    const w = this.wep(s);
    if (s.reloadUntil || s.reserve <= 0 || s.mag[s.weapon] >= w.mag) return;
    s.reloadUntil = now + w.reload * 1000; s.healUntil = 0;
    this.snapshot(s);
  }
  switch(m: Member, w: unknown): void {
    const s = this.seat(m);
    if (!s || (w !== 'pistol' && w !== 'shotgun') || !s.has[w] || s.weapon === w || s.reloadUntil) return;
    s.weapon = w; this.snapshot(s);
  }
  grab(m: Member, id: unknown): void {
    const s = this.seat(m);
    if (!s || typeof id !== 'string') return;
    if (id.startsWith('d')) return this.takePile(m, s, id);
    const l = lootById(this.run.seed, id);
    if (!l) return;
    if (this.taken.has(id)) return void this.hooks.send(m, { t: 'rl', id });
    if (dist(this.pos(s), l) > PLAYER.pickup + 1) return;
    const info = ITEMS[l.kind];
    const full = (kind: ItemKind): void => this.hooks.send(m, { t: 'rn', what: 'full', kind, id });
    if (l.kind === 'ammo') { if (s.reserve >= CAP.reserve) return full('ammo'); s.reserve = Math.min(CAP.reserve, s.reserve + info.amount); }
    else if (l.kind === 'medkit') { if (s.medkits >= CAP.medkits) return full('medkit'); s.medkits++; }
    else if (l.kind === 'bomb') { if (s.bombs >= CAP.bombs) return full('bomb'); s.bombs++; }
    else if (l.kind === 'crate') this.open(m, s, id);
    else if (l.kind === 'scrap') s.scrap += info.amount;
    else if (!s.has.shotgun) { s.has.shotgun = true; s.mag.shotgun = WEAPONS.shotgun.mag; s.weapon = 'shotgun'; s.reloadUntil = 0; }
    else if (s.reserve >= CAP.reserve) return full('ammo');
    else s.reserve = Math.min(CAP.reserve, s.reserve + ITEMS.ammo.amount);
    this.taken.add(id);
    const text = JSON.stringify({ t: 'rl', id });
    for (const o of this.hooks.all()) o.send(text);
    this.snapshot(s);
  }
  /** A crate: scrap, and one more thing if the pack has room for it. */
  private open(m: Member, s: Seat, id: string): void {
    const scrap = CRATE.scrapMin + Math.floor(this.hooks.rnd() * (CRATE.scrapMax - CRATE.scrapMin + 1));
    s.scrap += scrap;
    const sum = CRATE.extra.reduce((a, [, v]) => a + v, 0);
    let r = this.hooks.rnd() * sum, extra: ItemKind = 'ammo';
    for (const [k, v] of CRATE.extra) { if (r < v) { extra = k; break; } r -= v; }
    let got: ItemKind | undefined;
    if (extra === 'ammo' && s.reserve < CAP.reserve) { s.reserve = Math.min(CAP.reserve, s.reserve + ITEMS.ammo.amount); got = 'ammo'; }
    else if (extra === 'medkit' && s.medkits < CAP.medkits) { s.medkits++; got = 'medkit'; }
    else if (extra === 'bomb' && s.bombs < CAP.bombs) { s.bombs++; got = 'bomb'; }
    this.hooks.send(m, { t: 'rn', what: 'crate', scrap, extra: got, id });
  }
  /** `what` is 'medkit' (works after two quiet seconds) or 'bomb' (thrown `d` metres along `yaw`, stopping at a wall). */
  use(m: Member, what: unknown, yaw: unknown, d: unknown, now: number): void {
    const s = this.seat(m);
    if (!s) return;
    if (what === 'medkit') {
      if (s.medkits <= 0 || s.healUntil || s.hp >= PLAYER.hp) return;
      s.medkits--; s.healUntil = now + MEDKIT.hold; s.healAt = { ...this.pos(s) };
    } else if (what === 'bomb') {
      if (s.bombs <= 0 || typeof yaw !== 'number' || !Number.isFinite(yaw)) return;
      const from = this.pos(s), far = Math.min(8, Math.max(1, typeof d === 'number' && Number.isFinite(d) ? d : 5)), wall = ray(this.run.seed, from, yaw, far, []).wall, at = Math.max(0.5, Math.min(far, wall - 0.3));
      const x = from.x + Math.sin(yaw) * at, z = from.z + Math.cos(yaw) * at;
      s.bombs--; this.bombs.push({ x, z, at: now + BOMB.fuse, by: m.id });
      const text = JSON.stringify({ t: 'rk', x: r2(x), z: r2(z), fuse: BOMB.fuse });
      for (const o of this.hooks.all()) o.send(text);
    } else return;
    this.snapshot(s);
  }
  private hurt(s: Seat, dmg: number, now: number, by: Seat | null, how: RaidFeedMsg['by']): void {
    if (!s.alive || dmg <= 0) return;
    dmg *= armorTaken(s.gear.armor);
    if (dmg >= 0.5 && dmg < 1) dmg = 1;
    s.hp = Math.max(0, s.hp - dmg); s.healUntil = 0;
    if (s.hp > 0) return;
    s.alive = false; s.fell = now; s.by = by && by !== s ? by.m.id : '';
    if (by && by !== s && by.team !== s.team) { by.kills++; if (!by.mind) this.hooks.act(by.m.uid, 'raid_kill'); }
    this.drop(s);
    this.feed(s, by && by !== s ? by : null, how);
  }
  private feedN = 0;
  /** Tells everybody in the raid that a body fell (players and bots alike); each is told whether it is about them. */
  private feed(s: Seat, by: Seat | null, how: RaidFeedMsg['by']): void {
    const name = (o: Seat): string => (o.m.card.nick ?? 'Гість').slice(0, 16), id = `x${++this.feedN}`;
    const msg: RaidFeedMsg = { t: 'rx', id, victim: name(s), by: how, ...(by ? { killer: name(by) } : {}) };
    for (const o of this.hooks.all()) o.send(JSON.stringify(o.id === s.m.id || o.id === by?.m.id ? { ...msg, you: true } : msg));
  }
  /** A fallen body leaves what it carried in a pile where it fell. */
  private drop(s: Seat): void {
    const p = this.pos(s), pile = { x: p.x, z: p.z, ammo: s.reserve + s.mag.pistol + (s.has.shotgun ? s.mag.shotgun : 0), medkits: s.medkits, bombs: s.bombs, scrap: s.scrap, shotgun: s.has.shotgun };
    s.scrap = 0; s.reserve = 0; s.medkits = 0; s.bombs = 0; s.mag.pistol = 0; s.mag.shotgun = 0; s.has.shotgun = false;
    const id = `d${++this.pileN}`;
    this.piles.set(id, pile);
    const text = JSON.stringify({ t: 'rd', id, x: r2(p.x), z: r2(p.z) });
    for (const o of this.hooks.all()) o.send(text);
  }
  /** A pick-up from a pile: what the pack has room for; the rest stays. The pile goes when it is empty. */
  private takePile(m: Member, s: Seat, id: string): void {
    const p = this.piles.get(id);
    if (!p) return void this.hooks.send(m, { t: 'rl', id });
    if (dist(this.pos(s), p) > PLAYER.pickup + 1) return;
    const ammo = Math.min(p.ammo, CAP.reserve - s.reserve), kits = Math.min(p.medkits, CAP.medkits - s.medkits), bombs = Math.min(p.bombs, CAP.bombs - s.bombs), gun = p.shotgun && !s.has.shotgun;
    if (!ammo && !kits && !bombs && !p.scrap && !gun) return void this.hooks.send(m, { t: 'rn', what: 'full', kind: 'ammo', id });
    s.reserve += ammo; p.ammo -= ammo; s.medkits += kits; p.medkits -= kits; s.bombs += bombs; p.bombs -= bombs;
    s.scrap += p.scrap; p.scrap = 0;
    if (gun) { s.has.shotgun = true; s.mag.shotgun = WEAPONS.shotgun.mag; p.shotgun = false; }
    if (!p.ammo && !p.medkits && !p.bombs && !p.shotgun) {
      this.piles.delete(id);
      const text = JSON.stringify({ t: 'rl', id });
      for (const o of this.hooks.all()) o.send(text);
    }
    this.snapshot(s);
  }

  /** Five times a second: the storm, medkits, bombs, monsters, the exit, the fallen. `dt` is in seconds. */
  /** The last time the game was told; snapshots count the raid's end from it. */
  private clock = 0;
  tick(now: number, dt: number): void {
    this.clock = now;
    const t = now - this.run.start;
    for (const s of this.seats.values()) {
      if (!s.alive || s.leaving) continue;
      this.settle(s, now);
      const p = this.pos(s);
      this.hurt(s, stormHit(p, t, dt), now, null, 'storm');
      if (s.healUntil) {
        if (s.healAt && dist(p, s.healAt) > 0.6) s.healUntil = 0;
        else if (now >= s.healUntil) { s.hp = Math.min(PLAYER.hp, s.hp + ITEMS.medkit.amount); s.healUntil = 0; }
      }
    }
    // Bombs that are due: they hurt monsters and bodies alike, the thrower too.
    const due = this.bombs.filter((b) => now >= b.at);
    this.bombs = this.bombs.filter((b) => now < b.at);
    for (const b of due) {
      // A bomb hurts the thrower and every body of the other teams, never the thrower's own team.
      const by = this.seats.get(b.by) ?? null, bodies: Target[] = [...this.seats.values()].filter((s) => s.alive && (!by || s === by || s.team !== by.team)).map((s) => ({ id: `p:${s.m.id}`, ...this.pos(s), r: PLAYER.radius }));
      for (const [id, dmg] of blast(this.run.seed, b, [...[...this.monsters.values()].map((q) => ({ id: q.id, x: q.x, z: q.z, r: MONSTERS[q.kind].radius })), ...bodies])) this.strike(by, id, dmg, now, 'bomb');
      const text = JSON.stringify({ t: 'rk', x: r2(b.x), z: r2(b.z), boom: true });
      for (const o of this.hooks.all()) o.send(text);
    }
    this.think(now, dt);
    // Monsters near a living body wake; the rest stand.
    const bodies: Body[] = [...this.seats.values()].map((s) => ({ id: s.m.id, ...this.pos(s), alive: s.alive }));
    for (const q of this.monsters.values()) {
      if (!bodies.some((b) => b.alive && dist(b, q) <= ACTIVE)) continue;
      for (const bite of stepMonster(this.run.seed, q, bodies, dt)) { const s = this.seats.get(bite.id); if (s) { this.hurt(s, bite.damage, now, null, 'monster'); const b = bodies.find((o) => o.id === bite.id); if (b) b.alive = s.alive; } }
    }
    for (const s of [...this.seats.values()]) {
      if (s.leaving) continue;
      if (s.mind) {
        if (!s.alive) { if (now - s.fell >= FALL) this.gone(s); continue; }
        if (onExit(this.pos(s))) s.exitMs += dt * 1000; else s.exitMs = 0;
        if (s.exitMs >= RAID.exitHold) this.gone(s);
        continue;
      }
      if (!s.alive) { if (now - s.fell >= FALL) { s.leaving = true; this.hooks.end(s.m, 'dead', { kills: s.kills, ...(s.by ? { by: this.seats.get(s.by)?.m.card.nick ?? '' } : {}) }); } continue; }
      if (onExit(this.pos(s))) s.exitMs += dt * 1000; else s.exitMs = 0;
      if (s.exitMs >= RAID.exitHold) this.extract(s, now);
    }
    for (const s of this.seats.values()) if (!s.leaving && !s.mind) this.snapshot(s);
  }
  /** The bots, one step: each sees what a player could, and answers with the moves a player has (walk, shoot, reload, heal, throw, pick up). */
  private think(now: number, dt: number): void {
    const t = now - this.run.start, plan = { n: 1 }, bots = [...this.seats.values()].filter((s) => s.mind && s.alive && !s.leaving);
    if (!bots.length) return;
    const spots = [...this.floor.filter((l) => !this.taken.has(l.id)), ...[...this.piles].map(([id, p]) => ({ id, x: p.x, z: p.z }))];
    for (const s of bots) {
      const p = this.pos(s), mind = s.mind!;
      const foes = [
        ...[...this.seats.values()].filter((o) => o.alive && !o.leaving && o.team !== s.team).map((o) => ({ id: o.m.id, ...this.pos(o) })),
        ...[...this.monsters.values()].filter((q) => dist(p, q) < 16).map((q) => ({ id: q.id, x: q.x, z: q.z })),
      ];
      const near = spots.filter((l) => dist(p, l) < 31);
      const act = think(this.run.seed, mind, { ...p, hp: s.hp, mag: s.mag[s.weapon], reserve: s.reserve, medkits: s.medkits, bombs: s.bombs, weapon: s.weapon, reloading: !!s.reloadUntil, healing: !!s.healUntil }, foes, near, t, dt, this.hooks.rnd, plan);
      if (act.heal) this.use(s.m, 'medkit', 0, 0, now);
      if (act.reload) this.reload(s.m, now);
      if (act.grab) this.grab(s.m, act.grab);
      if (act.bomb) this.use(s.m, 'bomb', act.bomb.yaw, act.bomb.d, now);
      if (act.fire !== null) this.fire(s.m, act.fire, now);
      let moved = false;
      if (act.walk && !s.healUntil) {
        const d = dist(p, act.walk), step = Math.min(d, BOT.speed * dt);
        if (step > 0.01) {
          const dx = ((act.walk.x - p.x) / d) * step, dz = ((act.walk.z - p.z) / d) * step, r = 0.3;
          let x = p.x, z = p.z;
          if (!raidBlocked(this.run.seed, p.x + dx, p.z + dz, r)) { x += dx; z += dz; } else if (!raidBlocked(this.run.seed, p.x + dx, p.z, r)) x += dx; else if (!raidBlocked(this.run.seed, p.x, p.z + dz, r)) z += dz;
          if (x !== p.x || z !== p.z) { s.m.raid!.last = { x, z, at: now }; moved = true; }
        }
      }
      if (moved || act.yaw !== null) { const text = this.move(s, act.yaw ?? 0); for (const o of this.hooks.all()) o.send(text); }
    }
  }
  private extract(s: Seat, now: number): void {
    s.leaving = true;
    const stayed = now - this.run.start >= MIN_STAY, scrap = s.scrap, kills = s.kills;
    // What was carried out is kept (whatever the pay); the counter for the achievements goes on with it.
    if (scrap > 0) void this.hooks.bank(s.m.uid ?? '', scrap).catch((e: Error) => console.error('raid_bank', e.message));
    this.hooks.act(s.m.uid ?? '', 'raid_exit');
    void (stayed ? this.hooks.pay(s.m.uid ?? '') : Promise.resolve(0)).catch(() => 0).then((pay) => { if (this.seats.has(s.m.id)) this.hooks.end(s.m, 'exit', { pay, scrap, kills, early: !stayed }); });
  }

  /** What the body knows: itself, and the monsters it can see coming (within `ACTIVE`). */
  snapshot(s: Seat): void {
    const p = this.pos(s), w = this.wep(s);
    this.hooks.send(s.m, {
      t: 'rw', hp: Math.round(s.hp), alive: s.alive, w: s.weapon, has: s.has, mag: s.mag[s.weapon], size: w.mag, reserve: s.reserve, medkits: s.medkits, bombs: s.bombs, scrap: s.scrap, kills: s.kills,
      reloading: !!s.reloadUntil, healing: !!s.healUntil, exit: Math.min(1, s.exitMs / RAID.exitHold),
      left: Math.max(0, this.run.endsAt - (this.clock || Date.now())), out: stormHit(p, (this.clock || Date.now()) - this.run.start, 1) > 0,
      x: r2(p.x), z: r2(p.z), armor: s.gear.armor,
      mates: [...this.seats.values()].filter((o) => o !== s && o.team === s.team && o.alive && !o.leaving).map((o): [string, string, number, number, number] => { const q = this.pos(o); return [o.m.id, (o.m.card.nick ?? 'Гість').slice(0, 16), Math.round(o.hp), r2(q.x), r2(q.z)]; }),
      mons: [...this.monsters.values()].filter((q) => dist(p, q) <= ACTIVE).map((q) => [q.id, q.kind[0], r2(q.x), r2(q.z), Math.round(q.hp)]),
    });
  }
}
