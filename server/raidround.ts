/** One match of the round mode on «Дзеркальний бар»: bodies, shots, the plant and the defuse, roles and their abilities, bots for the empty places. The browser only
 * asks; every number is the server's. The rules of rounds are in `src/game/raid/round.ts`, the roles in `roles.ts`; this puts bodies under them. It knows nothing of
 * halls: a body is a `RoundPlayer` with a way to send it a message, so the hall code (a later step) only has to hand it people and their moves. */
import type { Point } from '../src/game/logic';
import type { PlayerStats } from '../src/game/ranks';
import { MIRROR_SEED, raidBlocked } from '../src/game/raid/arena';
import { mirrorBarSpawns, mirrorBarWalls, siteAt } from '../src/game/raid/mirrorbar';
import { checkMove, type Last } from '../src/game/raid/move';
import { bounceOff } from '../src/game/raid/ricochet';
import { ROUND, newMatch, sideOf, stepRound, type RoundEvent, type RoundState, type Side, type Team } from '../src/game/raid/round';
import { newRoundMind, thinkRound, type Intent, type RoundMind } from '../src/game/raid/roundbot';
import type { RoundBackMsg, RoundEffectMsg, RoundFeedMsg, RoundPhaseMsg, RoundRefuseMsg, RoundRevealMsg, RoundSiteMsg } from '../src/game/raid/roundnet';
import { abilityOf, abilityReady, resolveRole, type Ability, type RoleId } from '../src/game/raid/roles';
import { PLAYER, WEAPONS, type WeaponId } from '../src/game/raid/rules';
import type { RaidSnap } from '../src/game/raid/net';
import { randomAppearance } from '../src/models/look';
import { clear, damageAt, ray, type Target } from '../src/game/raid/shoot';

export interface RoundPlayer { id: string; uid: string; nick: string; /** How the body looks, for the others to draw (bots get one made for them). */ look?: object; /** Takes the JSON text of a message, as a hall member does. */ send: (text: string) => void }
export interface RoundHooks {
  rnd: () => number;
  /** Called once, when the match is over. */
  over?: (r: MatchResult) => void;
}
export interface MatchResult { winner: Team; score: Record<Team, number>; rounds: number; players: { id: string; uid: string; nick: string; bot: boolean; team: Team; kills: number; role: RoleId | null }[] }
export type AbilityResult = RoundRefuseMsg['why'] | 'ok';

interface Seat {
  p: RoundPlayer; team: Team; bot: boolean; nth: number;
  hp: number; alive: boolean; pos: Point; start: Point; last: Last | null;
  weapon: WeaponId; mag: Record<WeaponId, number>; reloadUntil: number; next: number;
  kills: number; hold: 'plant' | 'defuse' | null;
  mind: RoundMind; /** Which site a bot's side sends it to this round. */ site: number;
  /** The role, when this body has one (bots have none), and when each ability may be used again. */
  role: RoleId | null; readyAt: [number, number];
  /** Metres of walking the body may still cover right now: the server's own speed limit, which a slow lowers. */
  credit: number;
  /** Which way the body faces, and the last place the others were told it stood (bots only: people tell their own). */
  yaw: number; sent: Point | null;
  /** Until when this body is slowed, shoots without spread, has the next shot ignore smoke and fake bodies, or has the next shot bounce. */
  slowUntil: number; chalkUntil: number; trumpUntil: number; breakUntil: number;
}
/** A patch of ground with an effect: a heal zone or smoke. */
interface Zone { kind: 'cocktail' | 'smoke'; team: Team; x: number; z: number; r: number; until: number; heal: number }
/** A fake body, shown to the other team as an enemy. A shot can take it down. */
interface Decoy { id: string; team: Team; x: number; z: number; until: number }
interface Echo { team: Team; by: string; until: number; r: number }

const BOT_NAMES = ['Ярема', 'Гриць', 'Оксен', 'Мирон', 'Зоряна', 'Левко', 'Тарас', 'Орися'];
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);
const r2 = (v: number): number => Math.round(v * 100) / 100;
const bell = (rnd: () => number): number => (rnd() + rnd() + rnd()) / 1.5 - 1;
/** A bot walks at this many metres a second (the same as in the raid). */
const BOT_SPEED = 4.5;
/** The server's speed limit counts distance, not single steps: a body may bank this many seconds of walking, and no more. */
const BANK = 0.25;
/** How often reveals are sent, ms. */
/** How far a body can be seen, metres. */
const SIGHT = 28;
const REVEAL_EVERY = 200;
const SLOWED = 0.5;
const other = (t: Team): Team => (t === 'a' ? 'b' : 'a');
/** Whether the straight line between two points passes through the circle. */
function crosses(a: Point, b: Point, c: Point, r: number): boolean {
  const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz;
  const t = len2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / len2));
  return Math.hypot(a.x + dx * t - c.x, a.z + dz * t - c.z) <= r;
}

export class RaidRound {
  readonly seats = new Map<string, Seat>();
  readonly state: RoundState;
  private zones: Zone[] = [];
  private decoys: Decoy[] = [];
  private echoes: Echo[] = [];
  private botN = 0;
  private extraN = 0;
  private lastSent = 0;
  private lastReveal = 0;
  private lastSnap = 0;
  private revealed: Record<Team, boolean> = { a: false, b: false };
  private over = false;
  private clock: number;
  private attackSite: number | null = null;

  constructor(private hooks: RoundHooks, now: number) { this.state = newMatch(now); this.clock = now; }

  /** Puts a person in a team; false when the team is full. */
  join(p: RoundPlayer, team: Team): boolean {
    if (this.seats.has(p.id) || this.count(team) >= ROUND.team) return false;
    this.seat(p, team, false);
    return true;
  }
  private count(team: Team): number { let n = 0; for (const s of this.seats.values()) if (s.team === team) n++; return n; }
  private seat(p: RoundPlayer, team: Team, bot: boolean): void {
    const nth = this.count(team), pos = { x: 0, z: 0 };
    this.seats.set(p.id, { p, team, bot, nth, hp: PLAYER.hp, alive: true, pos, start: pos, last: null, weapon: 'pistol', mag: { pistol: WEAPONS.pistol.mag, shotgun: WEAPONS.shotgun.mag }, reloadUntil: 0, next: 0, kills: 0, hold: null, mind: newRoundMind(), site: 0, role: null, readyAt: [0, 0], credit: 0, yaw: 0, sent: null, slowUntil: 0, chalkUntil: 0, trumpUntil: 0, breakUntil: 0 });
  }
  /** What role a person asks for, with what the server counts about them. They get it only if it is open to them and nobody in their team has it; the role they got is returned. */
  setRole(id: string, want: unknown, stats: PlayerStats): RoleId | null {
    const s = this.seats.get(id);
    if (!s || s.bot) return null;
    const r = resolveRole(want, stats);
    for (const o of this.seats.values()) if (o !== s && o.team === s.team && o.role === r) { s.role = null; return null; }
    s.role = r;
    return r;
  }
  /** Bots take the places nobody took, up to a full team on each side (`fill` is off in tests that want only people), and everybody is put at their start. */
  begin(fill = true): void {
    for (const team of ['a', 'b'] as Team[]) while (fill && this.count(team) < ROUND.team) {
      const n = this.botN++;
      const nick = `${BOT_NAMES[n % BOT_NAMES.length]} (бот)`;
      this.seat({ id: `bot${n}`, uid: '', nick, look: randomAppearance(this.hooks.rnd, nick), send: () => undefined }, team, true);
    }
    this.reset();
    this.introduce();
    this.broadcast();
  }
  /** Tells the people in the match about the bots in it, so their browsers draw them. */
  private introduce(): void {
    // The people already know each other from the hall; everything else is shown only when it can be seen.
    const humans = [...this.seats.values()].filter((s) => !s.bot);
    for (const v of humans) this.seen.set(v.p.id, new Set(humans.filter((o) => o !== v).map((o) => o.p.id)));
    this.sight();
    this.moveBots(true);
  }
  /** Bodies each person's browser has been told about right now (the browser draws only these). */
  private seen = new Map<string, Set<string>>();
  /** Enemies an echo shows each team now, whatever stands between. */
  private echoSeen: Record<Team, Set<string>> = { a: new Set(), b: new Set() };
  private lastSight = 0;
  /** A body is seen by its own team, by whoever has a clear line to it within sight and no smoke in the way, and by a team whose echo reaches it. */
  private canSee(v: Seat, t: Seat): boolean {
    if (v.team === t.team) return true;
    if (!t.alive) return false;
    if (this.echoSeen[v.team].has(t.p.id)) return true;
    return dist(v.pos, t.pos) <= SIGHT && !this.smoked(v.pos, t.pos) && clear(MIRROR_SEED, v.pos, t.pos);
  }
  /** Shows each person the bodies that came into sight and hides those that left it. */
  private sight(): void {
    for (const v of this.seats.values()) {
      if (v.bot) continue;
      const set = this.seen.get(v.p.id) ?? new Set<string>();
      this.seen.set(v.p.id, set);
      for (const t of this.seats.values()) {
        if (t === v) continue;
        const ok = this.canSee(v, t), had = set.has(t.p.id);
        if (ok && !had) {
          set.add(t.p.id);
          if (t.p.look) v.p.send(JSON.stringify({ t: 'in', id: t.p.id, a: t.p.look, people: this.seats.size }));
          v.p.send(this.placeOf(t));
        } else if (!ok && had) {
          set.delete(t.p.id);
          v.p.send(JSON.stringify({ t: 'out', id: t.p.id, people: this.seats.size }));
        }
      }
    }
  }
  private placeOf(s: Seat): string { return JSON.stringify({ t: 's', id: s.p.id, x: r2(s.pos.x), z: r2(s.pos.z), tx: r2(s.pos.x), tz: r2(s.pos.z), yaw: r2(s.yaw), h: 1, floor: 'maze', pose: s.alive ? 'walk' : 'stand', held: '' }); }
  /** Passes a body's new place on to those who can see it. */
  relay(id: string, text: string): void {
    for (const v of this.seats.values()) if (!v.bot && v.p.id !== id && this.seen.get(v.p.id)?.has(id)) v.p.send(text);
  }
  /** A person who leaves mid-match: their body stays in the match as a bot, so the teams stay full. */
  release(id: string): void {
    const s = this.seats.get(id);
    if (!s || s.bot) return;
    for (const set of this.seen.values()) set.delete(id);
    this.seen.delete(id);
    s.bot = true; s.role = null; s.hold = null; s.mind = newRoundMind();
    s.p = { id, uid: '', nick: `${s.p.nick} (бот)`, look: s.p.look, send: () => undefined };
  }
  /** Ids of the people (not bots) still in the match. */
  humans(): string[] { return [...this.seats.values()].filter((s) => !s.bot).map((s) => s.p.id); }
  remove(id: string): void { this.seats.delete(id); }

  /** Everybody back at their start with full health, magazines and abilities; the bots choose where to go. */
  private reset(): void {
    const sp = mirrorBarSpawns();
    for (const s of this.seats.values()) {
      const side = sideOf(s.team, this.state.round), row = side === 'atk' ? sp.atk : sp.def;
      s.start = { ...row[s.nth % row.length] }; s.pos = { ...s.start }; s.last = null;
      s.hp = PLAYER.hp; s.alive = true; s.hold = null; s.reloadUntil = 0; s.next = 0; s.credit = 0;
      s.readyAt = [0, 0]; s.slowUntil = 0; s.chalkUntil = 0; s.trumpUntil = 0; s.breakUntil = 0;
      s.mag = { pistol: WEAPONS.pistol.mag, shotgun: WEAPONS.shotgun.mag }; s.weapon = 'pistol';
      s.mind = newRoundMind(); s.site = side === 'atk' ? (this.attackSite ??= this.hooks.rnd() < 0.5 ? 0 : 1) : s.nth % 2;
    }
    this.attackSite = null;
    this.zones = []; this.decoys = []; this.echoes = []; this.echoSeen = { a: new Set(), b: new Set() };
    for (const team of ['a', 'b'] as Team[]) this.sendReveal(team, []);
    // Everybody is put back at their start, and told so: the browser moves the hero there.
    this.each((o) => o.p.send(JSON.stringify({ t: 'rb', x: r2(o.start.x), z: r2(o.start.z) } satisfies RoundBackMsg)));
    this.moveBots(true);
  }

  /** Where a body is now. */
  at(id: string): Point | null { return this.seats.get(id)?.pos ?? null; }
  alive(id: string): boolean { return !!this.seats.get(id)?.alive; }
  sideOf(id: string): Side | null { const s = this.seats.get(id); return s ? sideOf(s.team, this.state.round) : null; }

  /** The browser says where it is. Only in the round itself, only for a living body, and only a step that the walls, and the distance its speed allows since the last, permit; otherwise it is put back. */
  move(id: string, to: Point, now: number): void {
    const s = this.seats.get(id);
    if (!s || s.bot || !s.alive || this.state.phase !== 'action') return;
    const prev = s.last ?? { ...s.start, at: now - 100 };
    const scale = now < s.slowUntil ? SLOWED : 1, gap = Math.min(2, Math.max(0, (now - prev.at) / 1000));
    s.credit = Math.min(PLAYER.speedCheck * scale * BANK, s.credit + PLAYER.speedCheck * scale * gap);
    const step = Number.isFinite(to.x) && Number.isFinite(to.z) ? dist(prev, to) : Infinity, ok = checkMove(MIRROR_SEED, s.last, to, now, s.start);
    if (!ok.ok || step > s.credit) { const back = s.last ?? s.start; return void s.p.send(JSON.stringify({ t: 'rb', x: r2(back.x), z: r2(back.z) } satisfies RoundBackMsg)); }
    s.credit -= step;
    s.pos = { x: to.x, z: to.z }; s.last = { x: to.x, z: to.z, at: now };
  }
  /** The browser holds or lets go of the plant or defuse button. */
  holding(id: string, what: unknown): void {
    const s = this.seats.get(id);
    if (!s || s.bot || !s.alive) return;
    s.hold = what === 'plant' || what === 'defuse' ? what : null;
  }
  switchTo(id: string, w: unknown): void {
    const s = this.seats.get(id);
    if (!s || !s.alive || (w !== 'pistol' && w !== 'shotgun') || s.reloadUntil || this.state.phase !== 'action') return;
    s.weapon = w;
  }
  reload(id: string, now: number): void {
    const s = this.seats.get(id);
    if (!s || !s.alive || s.reloadUntil || s.mag[s.weapon] >= WEAPONS[s.weapon].mag || this.state.phase !== 'action') return;
    s.reloadUntil = now + WEAPONS[s.weapon].reload * 1000;
  }

  /** Whether smoke lies between two points. */
  private smoked(a: Point, b: Point): boolean { return this.zones.some((z) => z.kind === 'smoke' && crosses(a, b, z, z.r)); }

  /** A shot along `yaw`. Only in the round, with a loaded weapon that is ready; it can hurt only the other team, and smoke and fake bodies stand in its way unless the shooter has the trump. */
  fire(id: string, yaw: unknown, now: number): void {
    const s = this.seats.get(id);
    if (!s || !s.alive || this.state.phase !== 'action' || typeof yaw !== 'number' || !Number.isFinite(yaw)) return;
    this.settle(s, now);
    const w = WEAPONS[s.weapon];
    if (now < s.next || s.reloadUntil) return;
    if (s.mag[s.weapon] <= 0) return this.reload(id, now);
    s.next = now + 1000 / w.rate; s.mag[s.weapon]--; s.hold = null;
    const trump = now < s.trumpUntil, chalk = now < s.chalkUntil, bounce = now < s.breakUntil;
    if (trump) s.trumpUntil = 0;
    if (bounce) s.breakUntil = 0;
    const targets: Target[] = [];
    for (const o of this.seats.values()) if (o.alive && o.team !== s.team && (trump || !this.smoked(s.pos, o.pos))) targets.push({ id: o.p.id, ...o.pos, r: PLAYER.radius });
    if (!trump) for (const d of this.decoys) if (d.team !== s.team && !this.smoked(s.pos, d)) targets.push({ id: d.id, x: d.x, z: d.z, r: PLAYER.radius });
    const damage = new Map<string, number>(), ends: Point[] = [], via: Point[] = [];
    for (let k = 0; k < w.pellets; k++) {
      const a = yaw + (bell(this.hooks.rnd) * (chalk ? 0 : w.spread) * Math.PI) / 180, first = ray(MIRROR_SEED, s.pos, a, w.range, targets);
      if (first.hit) { damage.set(first.hit.id, (damage.get(first.hit.id) ?? 0) + damageAt(w, first.hit.dist)); ends.push({ x: s.pos.x + Math.sin(a) * first.hit.dist, z: s.pos.z + Math.cos(a) * first.hit.dist }); continue; }
      const b = bounce && first.wall < w.range ? bounceOff(mirrorBarWalls(), s.pos, a, first.wall) : null;
      if (!b) { ends.push({ x: s.pos.x + Math.sin(a) * first.wall, z: s.pos.z + Math.cos(a) * first.wall }); continue; }
      via.push(b.at);
      const left = w.range - first.wall, second = ray(MIRROR_SEED, b.at, b.yaw, left, targets), d2 = second.hit ? second.hit.dist : second.wall;
      if (second.hit) damage.set(second.hit.id, (damage.get(second.hit.id) ?? 0) + damageAt(w, first.wall + second.hit.dist));
      ends.push({ x: b.at.x + Math.sin(b.yaw) * d2, z: b.at.z + Math.cos(b.yaw) * d2 });
    }
    const shot = JSON.stringify({ t: 'rs', id, w: w.id, x: r2(s.pos.x), z: r2(s.pos.z), ends: ends.map((e) => ({ x: r2(e.x), z: r2(e.z) })), ...(via.length ? { via: via.map((e) => ({ x: r2(e.x), z: r2(e.z) })) } : {}) });
    this.each((o) => o.p.send(shot));
    for (const [tid, dmg] of damage) {
      const o = this.seats.get(tid);
      if (o) this.hurt(o, dmg, s, w.id);
      else this.decoys = this.decoys.filter((d) => d.id !== tid);
    }
  }
  private settle(s: Seat, now: number): void {
    if (s.reloadUntil && now >= s.reloadUntil) { s.mag[s.weapon] = WEAPONS[s.weapon].mag; s.reloadUntil = 0; }
  }
  private feedN = 0;
  private hurt(s: Seat, dmg: number, by: Seat, how: WeaponId): void {
    if (!s.alive || dmg <= 0) return;
    s.hp = Math.max(0, s.hp - dmg);
    if (s.hp > 0) return;
    s.alive = false; s.hold = null; by.kills++;
    const msg: RoundFeedMsg = { t: 'rx', id: `x${++this.feedN}`, victim: s.p.nick, killer: by.p.nick, by: how };
    this.each((o) => o.p.send(JSON.stringify(o === s || o === by ? { ...msg, you: true } : msg)));
  }

  /** A person uses the ability in `slot` (0 or 1) of their role. Thrown ones (`cocktail`, `bottle`) land `d` metres along `yaw`. Refusals are told to the user and returned. */
  ability(id: string, slot: unknown, now: number, yaw?: unknown, d?: unknown): AbilityResult {
    const s = this.seats.get(id);
    if (!s) return 'bad_slot';
    const no = (why: RoundRefuseMsg['why']): AbilityResult => { s.p.send(JSON.stringify({ t: 'rr', slot: typeof slot === 'number' ? slot : -1, why } satisfies RoundRefuseMsg)); return why; };
    if (slot !== 0 && slot !== 1) return no('bad_slot');
    if (!s.alive) return no('dead');
    if (this.state.phase !== 'action') return no('phase');
    const ab = abilityOf(s.role, slot);
    if (!ab) return no('no_role');
    if (!abilityReady(s.readyAt[slot], now)) return no('cooldown');
    s.readyAt[slot] = now + ab.cooldown;
    this.cast(s, ab, slot, now, typeof yaw === 'number' && Number.isFinite(yaw) ? yaw : 0, typeof d === 'number' && Number.isFinite(d) ? d : 4);
    return 'ok';
  }
  private cast(s: Seat, ab: Ability, slot: 0 | 1, now: number, yaw: number, far: number): void {
    const hit: string[] = [];
    let at: Point = { ...s.pos };
    // A thrown thing flies up to eight metres and stops short of a wall.
    const throwSpot = (): Point => { const f = Math.min(8, Math.max(1, far)), wall = ray(MIRROR_SEED, s.pos, yaw, f, []).wall, k = Math.max(0.5, Math.min(f, wall - 0.3)); return { x: s.pos.x + Math.sin(yaw) * k, z: s.pos.z + Math.cos(yaw) * k }; };
    switch (ab.id) {
      case 'shout':
        for (const o of this.seats.values()) if (o.alive && o.team !== s.team && dist(o.pos, s.pos) <= ab.radius!) { o.slowUntil = now + ab.duration; hit.push(o.p.id); }
        break;
      case 'echo': this.echoes.push({ team: s.team, by: s.p.id, until: now + ab.duration, r: ab.radius! }); break;
      case 'cocktail': at = throwSpot(); this.zones.push({ kind: 'cocktail', team: s.team, ...at, r: ab.radius!, until: now + ab.duration, heal: ab.heal! }); break;
      case 'bottle': at = throwSpot(); this.zones.push({ kind: 'smoke', team: s.team, ...at, r: ab.radius!, until: now + ab.duration, heal: 0 }); break;
      case 'bluff': this.decoys.push({ id: `z${++this.extraN}`, team: s.team, x: s.pos.x, z: s.pos.z, until: now + ab.duration }); break;
      case 'trump': s.trumpUntil = now + ab.duration; break;
      case 'break': s.breakUntil = now + ab.duration; break;
      case 'chalk': s.chalkUntil = now + ab.duration; break;
    }
    const msg: RoundEffectMsg = { t: 're', ability: ab.id, slot, by: s.p.id, x: r2(at.x), z: r2(at.z), ms: ab.duration, ...(ab.radius ? { r: ab.radius } : {}), ...(hit.length ? { hit } : {}), ready: ab.cooldown };
    const loud = ab.id === 'shout' || ab.id === 'cocktail' || ab.id === 'bottle';
    this.each((o) => { if (loud || o.team === s.team) o.p.send(JSON.stringify(o === s ? msg : { ...msg, ready: undefined })); });
  }

  private each(f: (s: Seat) => void): void { for (const s of this.seats.values()) if (!s.bot) f(s); }

  /** Time passes: reloads end, zones heal and fade, bots act, the rules of the round advance and what changed is told to everybody. `dt` is in seconds. */
  tick(now: number, dt: number): void {
    if (this.over) return;
    this.clock = now;
    const st = this.state;
    for (const s of this.seats.values()) this.settle(s, now);
    if (st.phase === 'action') {
      this.zones = this.zones.filter((z) => now < z.until);
      this.decoys = this.decoys.filter((d) => now < d.until);
      this.echoes = this.echoes.filter((e) => now < e.until);
      for (const z of this.zones) if (z.kind === 'cocktail') for (const o of this.seats.values()) if (o.alive && o.team === z.team && dist(o.pos, z) <= z.r) o.hp = Math.min(PLAYER.hp, o.hp + z.heal * dt);
      this.think(now, dt);
      this.moveBots(false);
      if (now - this.lastReveal >= REVEAL_EVERY) { this.lastReveal = now; this.reveals(); }
    }
    if (now - this.lastSight >= 100) { this.lastSight = now; this.sight(); }
    if (now - this.lastSnap >= REVEAL_EVERY) { this.lastSnap = now; this.snapshots(); }
    let atk = 0, def = 0, planter: { id: string; site: number } | null = null, defuser: { id: string } | null = null;
    for (const s of this.seats.values()) {
      if (!s.alive) continue;
      const side = sideOf(s.team, st.round);
      if (side === 'atk') atk++; else def++;
      const at = siteAt(s.pos);
      if (side === 'atk' && s.hold === 'plant' && at >= 0 && !st.planted && !planter) planter = { id: s.p.id, site: at };
      if (side === 'def' && s.hold === 'defuse' && st.planted && at === st.planted.site && !defuser) defuser = { id: s.p.id };
    }
    const events = stepRound(st, { atk, def, planter, defuser }, now, dt);
    for (const e of events) this.announce(e);
    if (events.some((e) => e.t === 'next')) this.reset();
    if (events.some((e) => e.t === 'end')) { this.zones = []; this.decoys = []; this.echoes = []; for (const team of ['a', 'b'] as Team[]) this.sendReveal(team, []); }
    if (events.length || now - this.lastSent >= 1000) this.broadcast();
  }

  /** What each team can see through walls: the enemies inside one of its echoes, and the fake bodies the other team has put down. */
  private reveals(): void {
    for (const team of ['a', 'b'] as Team[]) {
      const foes = new Map<string, { id: string; x: number; z: number }>(), echoed = new Set<string>();
      for (const e of this.echoes) if (e.team === team) {
        const by = this.seats.get(e.by);
        if (!by?.alive) continue;
        for (const o of this.seats.values()) if (o.alive && o.team !== team && dist(o.pos, by.pos) <= e.r) { foes.set(o.p.id, { id: o.p.id, x: r2(o.pos.x), z: r2(o.pos.z) }); echoed.add(o.p.id); }
      }
      // A bluff is shown to the other team whether it has an echo or not: that is what makes it a bluff.
      for (const d of this.decoys) if (d.team !== team) foes.set(d.id, { id: d.id, x: r2(d.x), z: r2(d.z) });
      this.echoSeen[team] = echoed;
      this.sendReveal(team, [...foes.values()]);
    }
  }
  private sendReveal(team: Team, foes: RoundRevealMsg['foes']): void {
    if (!foes.length && !this.revealed[team]) return;
    this.revealed[team] = foes.length > 0;
    const text = JSON.stringify({ t: 'rv', foes } satisfies RoundRevealMsg);
    for (const s of this.seats.values()) if (!s.bot && s.team === team) s.p.send(text);
  }

  private announce(e: RoundEvent): void {
    const st = this.state, site = (state: RoundSiteMsg['state'], extra: Partial<RoundSiteMsg> = {}): void => { const m: RoundSiteMsg = { t: 'rsite', state, ...extra }; const text = JSON.stringify(m); this.each((o) => o.p.send(text)); };
    if (e.t === 'planting') site('planting', { site: e.site, by: e.by });
    else if (e.t === 'plant_stop' || e.t === 'defuse_stop') site('stopped');
    else if (e.t === 'planted') site('planted', { site: e.site, by: e.by, left: ROUND.fuse });
    else if (e.t === 'defusing') site('defusing', { by: e.by, site: st.planted?.site });
    else if (e.t === 'end') { if (e.why === 'boom') site('detonated', { site: st.planted?.site }); else if (e.why === 'defused') site('defused', { site: st.planted?.site }); }
    else if (e.t === 'done') { this.over = true; this.hooks.over?.(this.result(e.winner)); }
  }
  private result(winner: Team): MatchResult {
    return { winner, score: { ...this.state.score }, rounds: this.state.round, players: [...this.seats.values()].map((s) => ({ id: s.p.id, uid: s.p.uid, nick: s.p.nick, bot: s.bot, team: s.team, kills: s.kills, role: s.role })) };
  }

  /** The bots: each shoots what it sees (smoke hides a body, a fake body is taken for a real one), and otherwise goes where its side needs it. */
  private think(now: number, dt: number): void {
    const st = this.state, sp = mirrorBarSpawns(), t = now;
    for (const s of this.seats.values()) {
      if (!s.bot || !s.alive) continue;
      const side = sideOf(s.team, st.round), site = sp.sites[(st.planted ? st.planted.site : s.site) % 2];
      let goal: Point = site, intent: Intent = 'guard';
      if (side === 'atk') { if (st.planted) goal = { x: site.x - 4, z: site.z }; else intent = 'plant'; }
      else if (st.planted) intent = 'defuse';
      const foes = [...this.seats.values()].filter((o) => o.alive && o.team !== s.team && !this.smoked(s.pos, o.pos)).map((o) => ({ id: o.p.id, ...o.pos }));
      for (const dec of this.decoys) if (dec.team !== s.team && !this.smoked(s.pos, dec)) foes.push({ id: dec.id, x: dec.x, z: dec.z });
      const act = thinkRound(MIRROR_SEED, s.mind, { ...s.pos, weapon: s.weapon, mag: s.mag[s.weapon], reloading: !!s.reloadUntil }, foes, goal, intent, t, this.hooks.rnd);
      s.hold = act.hold;
      if (act.yaw !== null) s.yaw = act.yaw; else if (act.walk) s.yaw = Math.atan2(act.walk.x - s.pos.x, act.walk.z - s.pos.z);
      if (act.reload) this.reload(s.p.id, now);
      if (act.fire !== null) this.fire(s.p.id, act.fire, now);
      if (act.walk && !s.reloadUntil) {
        const d = dist(s.pos, act.walk), step = Math.min(d, BOT_SPEED * (now < s.slowUntil ? SLOWED : 1) * dt);
        if (step > 0.01) {
          const dx = ((act.walk.x - s.pos.x) / d) * step, dz = ((act.walk.z - s.pos.z) / d) * step, free = (x: number, z: number): boolean => !raidBlocked(MIRROR_SEED, x, z, 0.3);
          if (free(s.pos.x + dx, s.pos.z + dz)) { s.pos = { x: s.pos.x + dx, z: s.pos.z + dz }; } else if (free(s.pos.x + dx, s.pos.z)) s.pos.x += dx; else if (free(s.pos.x, s.pos.z + dz)) s.pos.z += dz;
        }
      }
    }
  }

  /** Tells the people where the bots stand, for those that moved (all of them when `all`). */
  private moveBots(all: boolean): void {
    for (const s of this.seats.values()) {
      if (!s.bot) continue;
      if (!all && s.sent && dist(s.sent, s.pos) < 0.05) continue;
      s.sent = { ...s.pos };
      const text = JSON.stringify({ t: 's', id: s.p.id, x: r2(s.pos.x), z: r2(s.pos.z), tx: r2(s.pos.x), tz: r2(s.pos.z), yaw: r2(s.yaw), h: 1, floor: 'maze', pose: s.alive ? 'walk' : 'stand', held: '' });
      this.relay(s.p.id, text);
    }
  }
  /** What each person is told about their own body, in the shape the raid's panel already reads (there are no medkits, bombs or monsters here, and the magazines refill for nothing). */
  private snapshots(): void {
    this.each((o) => {
      const w = WEAPONS[o.weapon];
      const mates = [...this.seats.values()].filter((m) => m !== o && m.team === o.team && m.alive).map((m): [string, string, number, number, number] => [m.p.id, m.p.nick.slice(0, 16), Math.round(m.hp), r2(m.pos.x), r2(m.pos.z)]);
      const snap: RaidSnap = { t: 'rw', hp: Math.round(o.hp), alive: o.alive, w: o.weapon, has: { pistol: true, shotgun: true }, mag: o.mag[o.weapon], size: w.mag, reserve: 99, medkits: 0, bombs: 0, scrap: 0, kills: o.kills, reloading: !!o.reloadUntil, healing: false, exit: 0, left: Math.max(0, this.state.end - this.clock), out: false, x: r2(o.pos.x), z: r2(o.pos.z), armor: 0, mates, mons: [] };
      o.p.send(JSON.stringify(snap));
    });
  }

  /** The state of the match as each person sees it. */
  broadcast(): void {
    this.lastSent = this.clock;
    const st = this.state;
    this.each((o) => {
      const you = sideOf(o.team, st.round), foe = other(o.team);
      let mine = 0, theirs = 0;
      for (const s of this.seats.values()) if (s.alive) { if (s.team === o.team) mine++; else theirs++; }
      const msg: RoundPhaseMsg = { t: 'rp', round: st.round, phase: st.phase, you, mine: st.score[o.team], theirs: st.score[foe], left: Math.max(0, st.end - this.clock), alive: [mine, theirs] };
      if (st.winner && st.why && (st.phase === 'post' || st.phase === 'done')) msg.win = { side: st.winner, why: st.why, you: st.winner === you };
      if (st.phase === 'done' && st.matchWinner) msg.over = { won: st.matchWinner === o.team };
      o.p.send(JSON.stringify(msg));
    });
  }
}
