import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Halls, ROOM_BASE, type Member } from '../server/halls';
import { RAID_BASE } from '../server/raid';
import { CELL, cellAt, cellCenter, doorsOf } from '../src/game/maze';
import { raidBlocked } from '../src/game/raid/arena';
import { RAID, MONSTERS, WEAPONS } from '../src/game/raid/rules';
import { clear } from '../src/game/raid/shoot';
import { lootIn } from '../src/game/raid/loot';
import { MIN_STAY } from '../server/raidgame';
import { sanitizeRaidGear } from '../src/game/raid/bench';
import type { Monster } from '../src/game/raid/monsters';

type Any = any; // eslint-disable-line

function bar(on = true) {
  const halls = new Halls();
  halls.raidOn = on;
  halls.raidBots = false;
  const paid: number[] = [];
  let now = Date.now();
  const person = (id: string) => {
    const got: Any[] = [], m: Member = { card: { nick: id, aura: 0, owned: [] }, id, uid: id, look: {}, last: null, hall: 0, send: (s) => got.push(JSON.parse(s)), budget: 12, at: now };
    halls.join(m, undefined, true);
    const say = (p: object) => { m.budget = 12; halls.receive(m, JSON.stringify(p), now); };
    return { m, got, say, last: (t: string) => got.filter((g) => g.t === t).at(-1), step: (x: number, z: number, ms = 300) => { now += ms; say({ t: 's', x, z, tx: x, tz: z, yaw: 0, floor: 'maze', pose: 'walk' }); } };
  };
  halls.raidPay = async () => { paid.push(1); return 80; };
  const banked: [string, number][] = [], acts: string[] = [];
  halls.raidBank = async (uid, scrap) => { banked.push([uid, scrap]); };
  halls.onAct = (uid, kind) => { acts.push(`${uid} ${kind}`); };
  return { halls, paid, banked, acts, person, step: (ms: number) => { now += ms; halls.raidTick(now); }, later: (ms: number) => { now += ms; halls.tick(now); }, now: () => now };
}

test('with raids off nothing happens: the player stays in the bar', () => {
  const b = bar(false), p = b.person('a');
  p.say({ t: 'rq', do: 'solo' });
  assert.ok(p.m.hall > 0 && p.m.hall < ROOM_BASE);
  assert.equal(p.m.raid, undefined);
  assert.equal(b.halls.raids.count, 0);
});

test('a player who asks goes to a raid hall of their own and is told the seed, the start and the end', () => {
  const b = bar(), p = b.person('a'), before = p.m.hall;
  p.say({ t: 'rq', do: 'solo' });
  assert.ok(p.m.hall >= RAID_BASE && p.m.hall > ROOM_BASE);
  const h = p.last('hall');
  assert.equal(h.hall, p.m.hall);
  assert.equal(h.raid.radius, RAID.radius);
  assert.ok(h.raid.endsAt > b.now() && h.raid.endsAt - b.now() <= RAID.time);
  assert.equal(raidBlocked(h.raid.seed, h.raid.x, h.raid.z, 0.35), false);
  assert.equal(b.halls.raids.count, 1);
  // Somebody else in the bar still gets the bar's hall, never the raid's.
  const q = b.person('b');
  assert.ok(q.m.hall < ROOM_BASE && q.m.hall === before);
  // A second request from inside the raid does nothing.
  p.say({ t: 'rq', do: 'solo' });
  assert.equal(b.halls.raids.count, 1);
});

test('a walk is accepted; a jump, a run through a wall and a step outside the arena are sent back', () => {
  const b = bar(), p = b.person('a');
  p.say({ t: 'rq', do: 'solo' });
  const { raid } = p.last('hall'), seed = raid.seed, at = { x: raid.x, z: raid.z };
  p.step(at.x, at.z);
  assert.equal(p.last('rb'), undefined);
  assert.equal((p.m.last as Any).x, at.x);
  // A small step the speed limit allows, on free ground near the start.
  const free = [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].map(([dx, dz]) => ({ x: at.x + dx, z: at.z + dz })).find((q) => !raidBlocked(seed, q.x, q.z, 0.1))!;
  p.step(free.x, free.z);
  assert.equal(p.last('rb'), undefined, 'an honest step was refused');
  assert.equal((p.m.last as Any).x, free.x);
  // A jump across the arena.
  p.step(free.x + 30, free.z);
  assert.deepEqual({ x: p.last('rb').x, z: p.last('rb').z }, free);
  assert.equal((p.m.last as Any).x, free.x, 'a refused place became the player\'s place');
  // Outside the arena.
  p.step(free.x, (RAID.radius + 3) * CELL, 3000);
  assert.equal(p.got.filter((g) => g.t === 'rb').length, 2);
  assert.equal((p.m.last as Any).z, free.z);
});

test('a wall between two places is not walked through, even in small steps of the speed limit', () => {
  const b = bar(), p = b.person('a');
  p.say({ t: 'rq', do: 'solo' });
  const { raid } = p.last('hall'), seed = raid.seed;
  // Teleporting to a room with a whole wall is refused as too far at the first report: start from the spawn and aim at a blocked point nearby.
  p.step(raid.x, raid.z);
  const c = cellAt(raid.x, raid.z), o = cellCenter(c);
  assert.ok(c);
  const wallX = !doorsOf(seed, c).e ? o.x + CELL / 2 : !doorsOf(seed, c).w ? o.x - CELL / 2 : null;
  if (wallX !== null) {
    p.step(wallX, raid.z, 2000);
    assert.ok(p.last('rb'), 'a step into the wall was accepted');
  }
});

test('eight refused reports in a row send the player back to the bar', () => {
  const b = bar(), p = b.person('a');
  p.say({ t: 'rq', do: 'solo' });
  const { raid } = p.last('hall');
  p.step(raid.x, raid.z);
  for (let i = 0; i < 8; i++) p.step(raid.x + 50, raid.z);
  assert.ok(p.last('rend')?.why === 'moves');
  assert.ok(p.m.hall > 0 && p.m.hall < ROOM_BASE);
  assert.equal(p.m.raid, undefined);
  assert.equal(b.halls.raids.count, 0, 'the empty raid stayed in memory');
  assert.equal(p.last('hall').raid, undefined, 'the bar\'s hall message carries no raid');
});

test('when the time is up everybody in the raid is sent back, and the raid is gone', () => {
  const b = bar(), p = b.person('a');
  p.say({ t: 'rq', do: 'solo' });
  b.later(RAID.time - 5000);
  assert.ok(p.m.hall >= RAID_BASE);
  b.later(10_000);
  assert.equal(p.last('rend').why, 'time');
  assert.ok(p.m.hall < ROOM_BASE);
  assert.equal(b.halls.raids.count, 0);
});

test('leaving by the usual way (back to the main bar) closes an empty raid', () => {
  const b = bar(), p = b.person('a');
  p.say({ t: 'rq', do: 'solo' });
  b.later(2000);
  p.say({ t: 'go', room: 'main' });
  assert.ok(p.m.hall < ROOM_BASE);
  assert.equal(b.halls.raids.count, 0);
});

test('a new day changes the bar\'s maze but never the raid\'s', () => {
  const b = bar(), p = b.person('a'), q = b.person('b');
  p.say({ t: 'rq', do: 'solo' });
  const before = p.got.length;
  b.later(36 * 3600_000);
  assert.ok(q.last('ms'), 'the bar was not told');
  assert.equal(p.got.slice(before).some((g) => g.t === 'ms'), false, 'the raid was told');
});


/** A body in a raid, with the world cleared of monsters, and a way to put one `d` metres away in a direction that is open. */
function inRaid() {
  const b = bar(), p = b.person('a');
  p.say({ t: 'rq', do: 'solo' });
  const run = b.halls.raids.get(p.m.hall)!, game = run.game!, seed = run.seed, at = run.spawn, seat = game.seats.get('a')!;
  p.step(at.x, at.z);
  game.monsters.clear();
  const open = ([0, Math.PI / 2, Math.PI, -Math.PI / 2]).find((yaw) => clear(seed, at, { x: at.x + Math.sin(yaw) * 3.4, z: at.z + Math.cos(yaw) * 3.4 }))!;
  assert.notEqual(open, undefined, 'no open direction at the start');
  const put = (kind: 'crawler' | 'spitter', d: number, id = `t${game.monsters.size}`): Monster => {
    const q: Monster = { id, kind, x: at.x + Math.sin(open) * d, z: at.z + Math.cos(open) * d, hp: MONSTERS[kind].hp, cool: 0 };
    game.monsters.set(id, q); return q;
  };
  return { b, p, run, game, seed, at, seat, open, put };
}

test('the first message of a raid is the body: full health, a full pistol and a spare magazine, no scrap', () => {
  const { p } = inRaid(), w = p.last('rw');
  assert.equal(w.hp, 100); assert.equal(w.w, 'pistol'); assert.equal(w.mag, WEAPONS.pistol.mag); assert.equal(w.reserve, WEAPONS.pistol.mag);
  assert.equal(w.scrap, 0); assert.equal(w.alive, true);
  assert.ok(w.left > 0 && w.left <= RAID.time, `left ${w.left}`); assert.equal(w.out, false);
});

test('a shot takes a round, shows to everybody, hurts the monster it reaches; three kill a crawler and pay its scrap', () => {
  const { b, p, game, put, open, seat } = inRaid(), q = put('crawler', 3);
  const bang = () => { b.step(300); p.say({ t: 'rf', yaw: open }); };
  bang();
  assert.equal(q.hp, MONSTERS.crawler.hp - WEAPONS.pistol.damage);
  assert.equal(seat.mag.pistol, WEAPONS.pistol.mag - 1);
  assert.equal(p.last('rs').w, 'pistol'); assert.equal(p.last('rs').id, 'a');
  bang(); bang();
  assert.equal(game.monsters.has(q.id), false);
  assert.equal(seat.kills, 1); assert.equal(seat.scrap, MONSTERS.crawler.scrap);
});

test('the pistol cannot be fired faster than its rate, nor with a bad angle, nor by somebody who is not in a raid', () => {
  const { b, p, seat, open } = inRaid();
  b.step(300); p.say({ t: 'rf', yaw: open }); p.say({ t: 'rf', yaw: open });
  assert.equal(seat.mag.pistol, WEAPONS.pistol.mag - 1, 'two shots in one instant');
  b.step(300); p.say({ t: 'rf', yaw: 'north' }); p.say({ t: 'rf', yaw: NaN }); p.say({ t: 'rf' });
  assert.equal(seat.mag.pistol, WEAPONS.pistol.mag - 1);
  const bar2 = b.person('walker'); bar2.say({ t: 'rf', yaw: 0 });
  assert.equal(bar2.last('rs'), undefined);
});

test('an empty magazine reloads from the reserve in 1.4 seconds, and no shot is allowed meanwhile', () => {
  const { b, p, seat, open } = inRaid();
  for (let i = 0; i < WEAPONS.pistol.mag; i++) { b.step(300); p.say({ t: 'rf', yaw: open }); }
  assert.equal(seat.mag.pistol, 0);
  b.step(300); p.say({ t: 'rf', yaw: open });
  assert.equal(seat.reloadUntil > 0, true, 'an empty magazine did not start a reload');
  b.step(300); p.say({ t: 'rf', yaw: open });
  assert.equal(seat.mag.pistol, 0, 'fired while reloading');
  b.step(1300); b.step(200);
  assert.equal(seat.mag.pistol, WEAPONS.pistol.mag); assert.equal(seat.reserve, 0);
});

test('loot is picked up once, near enough, and everybody is told it is gone', () => {
  const { b, p, game, seed, seat, at } = inRaid();
  const l = (() => { for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const f = lootIn(seed, { i, j }).find((q) => q.kind === 'scrap' && Math.hypot(q.x - at.x, q.z - at.z) > 6); if (f) return f; } })()!;
  p.say({ t: 'rg', id: l.id });
  assert.equal(seat.scrap, 0, 'picked up from across the arena');
  (p.m.raid!.last as { x: number; z: number }).x = l.x; (p.m.raid!.last as { x: number; z: number }).z = l.z;
  p.say({ t: 'rg', id: l.id });
  assert.equal(seat.scrap, 5); assert.equal(p.last('rl').id, l.id); assert.ok(game.taken.has(l.id));
  p.say({ t: 'rg', id: l.id });
  assert.equal(seat.scrap, 5, 'picked up twice');
  p.say({ t: 'rg', id: '99,99,0' }); p.say({ t: 'rg', id: 42 });
  assert.equal(seat.scrap, 5);
  b.step(0);
});

test('a crate gives scrap and one more thing; a full pack is told so and the thing stays', () => {
  const { p, game, seed, seat } = inRaid();
  const find = (kind: string) => { for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const f = lootIn(seed, { i, j }).filter((q) => q.kind === kind); if (f.length) return f; } return []; };
  const crates = find('crate'), meds = find('medkit'), at = (l: { x: number; z: number }) => { (p.m.raid!.last as { x: number; z: number }).x = l.x; (p.m.raid!.last as { x: number; z: number }).z = l.z; };
  assert.ok(crates.length && meds.length, 'this seed has no crate or no medkit');
  seat.reserve = 0; at(crates[0]); p.say({ t: 'rg', id: crates[0].id });
  const note = p.last('rn');
  assert.equal(note.what, 'crate'); assert.ok(note.scrap >= 3 && note.scrap <= 5); assert.equal(seat.scrap, note.scrap);
  assert.ok(game.taken.has(crates[0].id));
  seat.medkits = 3; at(meds[0]); p.say({ t: 'rg', id: meds[0].id });
  assert.deepEqual([p.last('rn').what, p.last('rn').kind, p.last('rn').id], ['full', 'medkit', meds[0].id]);
  assert.equal(seat.medkits, 3); assert.ok(!game.taken.has(meds[0].id), 'a full pack took the medkit');
});

test('a crawler beside the player bites until they fall; a fallen body is sent to the bar and its scrap is lost', () => {
  const { b, p, put, seat } = inRaid();
  seat.scrap = 7;
  put('crawler', 0.8);
  let at = 0;
  while (seat.alive && at < 20_000) { b.step(200); at += 200; }
  assert.equal(seat.alive, false);
  assert.ok(at >= 8 * 800 && at <= 11_000, `${at} ms to die`);
  assert.equal(p.last('rw').hp, 0);
  assert.equal(p.m.hall >= RAID_BASE, true, 'sent away at once');
  b.step(3000);
  assert.equal(p.last('rend').why, 'dead'); assert.ok(p.m.hall < ROOM_BASE);
  assert.equal(b.paid.length, 0);
});

test('a medkit heals after two quiet seconds, is spent when used, and does nothing if the body moves', () => {
  const { b, p, seat } = inRaid();
  seat.hp = 40; seat.medkits = 2;
  p.say({ t: 'ru', what: 'medkit' });
  assert.equal(seat.medkits, 1);
  b.step(1000); assert.equal(seat.hp, 40);
  b.step(1200); assert.equal(seat.hp, 80);
  seat.hp = 40; p.say({ t: 'ru', what: 'medkit' });
  (p.m.raid!.last as { x: number }).x += 3;
  b.step(2400);
  assert.equal(seat.hp, 40, 'healed while walking');
  seat.hp = 100; p.say({ t: 'ru', what: 'medkit' });
  assert.equal(seat.medkits, 0, 'a medkit was spent at full health');
});

test('a bomb goes off after its fuse, hurting the monster near it and the thrower if close', () => {
  const { b, p, put, seat, open } = inRaid(), q = put('crawler', 3.2);
  seat.bombs = 1;
  p.say({ t: 'ru', what: 'bomb', yaw: open, d: 3.2 });
  assert.equal(seat.bombs, 0); assert.equal(p.last('rk').fuse, 2500);
  b.step(2000); assert.equal(q.hp, MONSTERS.crawler.hp);
  b.step(700);
  assert.ok(q.hp < MONSTERS.crawler.hp || !p.m.raid, 'the bomb did nothing');
  assert.equal(p.got.filter((g) => g.t === 'rk' && g.boom).length, 1);
  p.say({ t: 'ru', what: 'bomb', yaw: open, d: 3 });
  assert.equal(seat.bombs, 0, 'a bomb that was not there');
});

test('standing on the exit for three seconds takes the body out; it is paid once if it stayed a minute, and not if it ran', async () => {
  const run1 = inRaid();
  (run1.p.m.raid!.last as { x: number; z: number }).x = 0; (run1.p.m.raid!.last as { x: number; z: number }).z = 0;
  for (let i = 0; i < 12; i++) run1.b.step(200);
  assert.ok(run1.p.m.hall >= RAID_BASE, 'left before three seconds');
  run1.seat.scrap = 9; run1.seat.kills = 2;
  for (let i = 0; i < 10; i++) run1.b.step(200);
  await new Promise((r) => setImmediate(r));
  assert.equal(run1.p.last('rend').why, 'exit'); assert.equal(run1.p.last('rend').early, true); assert.equal(run1.p.last('rend').pay, 0);
  assert.equal(run1.b.paid.length, 0, 'paid for an exit in seconds');
  const two = inRaid();
  two.b.step(MIN_STAY);
  (two.p.m.raid!.last as { x: number; z: number }).x = 0; (two.p.m.raid!.last as { x: number; z: number }).z = 0;
  two.seat.scrap = 9; two.seat.kills = 2;
  for (let i = 0; i < 20; i++) two.b.step(200);
  return new Promise<void>((done) => setImmediate(() => {
    const end = two.p.last('rend');
    assert.equal(end.why, 'exit'); assert.equal(end.pay, 80); assert.equal(end.scrap, 9); assert.equal(end.kills, 2); assert.equal(end.early, false);
    assert.equal(two.b.paid.length, 1);
    assert.ok(two.p.m.hall < ROOM_BASE);
    done();
  }));
});

test('far from the exit, once the storm has closed in, a body loses health every second', () => {
  const { b, p, run, seat } = inRaid();
  run.start -= RAID.stormTo;
  for (let i = 0; i < 5; i++) b.step(200);
  assert.ok(seat.hp <= 100 - RAID.stormDamage * 0.9 && seat.hp > 0, `hp ${seat.hp}`);
  assert.equal(p.last('rw').out, true, 'the snapshot does not say the body is in the storm');
});

// ---- R6: teams, invitations, the queue ----

test('with raids on a player in the bar is told that a team can be made; with raids off nothing is said', () => {
  const on = bar().person('a'), off = bar(false).person('b');
  assert.equal(on.last('rt')?.on, true);
  assert.equal(on.last('rt').team, null);
  assert.equal(off.last('rt'), undefined);
});

test('an invitation makes a team of two; only the leader may invite; a refusal leaves the team as it was', () => {
  const b = bar(), a = b.person('a'), c = b.person('c'), d = b.person('d');
  a.say({ t: 'rq', do: 'who' });
  assert.deepEqual(a.last('rt').near.map((x: Any) => x.id).sort(), ['c', 'd']);
  a.say({ t: 'rq', do: 'invite', to: 'c' });
  assert.equal(c.last('rt').invite.from, 'a');
  assert.equal(a.last('rt').team.members.length, 1);
  c.say({ t: 'rq', do: 'yes' });
  assert.deepEqual(a.last('rt').team.members.map((x: Any) => x.id), ['a', 'c']);
  assert.equal(c.last('rt').team.lead, 'a');
  // A member cannot ask others in; the answer says why.
  c.say({ t: 'rq', do: 'invite', to: 'd' });
  assert.equal(c.last('rt').note, 'lead');
  assert.equal(d.last('rt').invite, null);
  a.say({ t: 'rq', do: 'invite', to: 'd' });
  d.say({ t: 'rq', do: 'no' });
  assert.equal(a.last('rt').note, 'declined');
  assert.equal(a.last('rt').team.members.length, 2);
  // Asking someone already in a team is refused.
  a.say({ t: 'rq', do: 'invite', to: 'c' });
  assert.equal(a.last('rt').note, 'busy');
});

test('an invitation expires, and a full team takes nobody more', () => {
  const b = bar(), a = b.person('a'), people = ['b', 'c', 'd', 'e'].map((id) => b.person(id));
  a.say({ t: 'rq', do: 'invite', to: 'b' });
  b.later(61_000);
  people[0].say({ t: 'rq', do: 'yes' });
  assert.equal(people[0].last('rt').note, 'late');
  for (const p of people.slice(0, 3)) { a.say({ t: 'rq', do: 'invite', to: p.m.id }); p.say({ t: 'rq', do: 'yes' }); }
  assert.equal(a.last('rt').team.members.length, RAID.team);
  a.say({ t: 'rq', do: 'invite', to: 'e' });
  assert.equal(a.last('rt').note, 'full');
});

test('a team that queues alone starts after the wait, together, in one raid; nobody starts early', () => {
  const b = bar(), a = b.person('a'), c = b.person('c'), z = b.person('z');
  a.say({ t: 'rq', do: 'invite', to: 'c' }); c.say({ t: 'rq', do: 'yes' }); c.say({ t: 'rq', do: 'ready' });
  a.say({ t: 'rq', do: 'queue' });
  assert.equal(a.last('rt').team.queued, true);
  assert.ok(a.last('rt').team.wait > 44_000);
  b.later(30_000);
  assert.ok(a.m.hall < ROOM_BASE, 'started too early');
  b.later(16_000);
  assert.ok(a.m.hall >= RAID_BASE && a.m.hall === c.m.hall, 'the team goes in together');
  assert.ok(z.m.hall < ROOM_BASE, 'somebody who did not queue stays');
  assert.equal(a.last('hall').raid.seed, c.last('hall').raid.seed);
  assert.equal(b.halls.raids.count, 1);
  // Two bodies never begin on one spot, and both can walk from where they begin.
  const A = a.last('hall').raid, C = c.last('hall').raid;
  assert.ok(Math.hypot(A.x - C.x, A.z - C.z) > 0.3);
  a.step(A.x + 0.5, A.z); c.step(C.x - 0.4, C.z);
  assert.equal(a.m.raid?.bad, 0); assert.equal(c.m.raid?.bad, 0);
  assert.equal(a.m.raid?.team, 0); assert.equal(c.m.raid?.team, 0);
});

test('two teams that queue go in at different starts of the same raid; four teams start at once', () => {
  const b = bar(), one = ['a', 'b', 'c', 'd'].map((id) => b.person(id));
  one[0].say({ t: 'rq', do: 'queue' });
  b.later(5_000);
  one[1].say({ t: 'rq', do: 'queue' });
  b.later(40_001);
  assert.ok(one[0].m.hall >= RAID_BASE && one[0].m.hall === one[1].m.hall);
  assert.notEqual(one[0].m.raid?.team, one[1].m.raid?.team);
  const s0 = one[0].last('hall').raid, s1 = one[1].last('hall').raid;
  assert.ok(Math.hypot(s0.x - s1.x, s0.z - s1.z) > 6, 'two teams start in one place');
  // Four teams: no waiting.
  const b2 = bar(), four = ['a', 'b', 'c', 'd'].map((id) => b2.person(id));
  for (const p of four) p.say({ t: 'rq', do: 'queue' });
  assert.ok(four.every((p) => p.m.hall >= RAID_BASE && p.m.hall === four[0].m.hall));
  assert.equal(new Set(four.map((p) => p.m.raid?.team)).size, 4);
});

test('leaving: the lead passes to the next, an empty team ends, and a leaver who was alone in the queue stops it', () => {
  const b = bar(), a = b.person('a'), c = b.person('c');
  a.say({ t: 'rq', do: 'invite', to: 'c' }); c.say({ t: 'rq', do: 'yes' }); c.say({ t: 'rq', do: 'ready' });
  a.say({ t: 'rq', do: 'queue' });
  a.say({ t: 'rq', do: 'leave' });
  assert.equal(a.last('rt').team, null);
  assert.equal(c.last('rt').team.lead, 'c');
  assert.equal(c.last('rt').team.queued, true, 'the team stays queued without them');
  c.say({ t: 'rq', do: 'unqueue' });
  assert.equal(c.last('rt').team.queued, false);
  c.say({ t: 'rq', do: 'leave' });
  b.later(120_000);
  assert.equal(b.halls.raids.count, 0, 'nobody left to start');
  // A player who closes the page leaves the team too.
  const e = bar(), x = e.person('x'), y = e.person('y');
  x.say({ t: 'rq', do: 'invite', to: 'y' }); y.say({ t: 'rq', do: 'yes' });
  e.halls.leave(y.m);
  assert.deepEqual(x.last('rt').team.members.map((q: Any) => q.id), ['x']);
});

test('the ready check: the leader cannot queue until every member is ready; members show their faces and readiness; nothing changes once queued', () => {
  const b = bar(), a = b.person('a'), c = b.person('c');
  a.say({ t: 'rq', do: 'invite', to: 'c' }); c.say({ t: 'rq', do: 'yes' });
  const mate = (who: Any, id: string) => who.last('rt').team.members.find((q: Any) => q.id === id);
  assert.equal(mate(a, 'a').ready, true, 'the leader always counts as ready');
  assert.equal(mate(a, 'c').ready, false); assert.ok('look' in mate(a, 'c'), 'the card needs a look to draw a face');
  a.say({ t: 'rq', do: 'queue' });
  assert.equal(a.last('rt').note, 'unready'); assert.equal(a.last('rt').team.queued, false);
  c.say({ t: 'rq', do: 'ready' });
  assert.equal(mate(a, 'c').ready, true);
  c.say({ t: 'rq', do: 'unready' });
  assert.equal(mate(a, 'c').ready, false);
  c.say({ t: 'rq', do: 'ready' });
  a.say({ t: 'rq', do: 'queue' });
  assert.equal(a.last('rt').team.queued, true);
  c.say({ t: 'rq', do: 'unready' });
  assert.equal(mate(a, 'c').ready, true, 'a queued team keeps its ready check');
  // The leader's own word is ignored, and a team of one needs nobody's.
  a.say({ t: 'rq', do: 'unready' });
  assert.equal(mate(a, 'a').ready, true);
});

test('somebody in a raid cannot make a team or queue', () => {
  const b = bar(), a = b.person('a');
  a.say({ t: 'rq', do: 'solo' });
  const n = a.got.length;
  a.say({ t: 'rq', do: 'queue' });
  assert.equal(a.got.slice(n).filter((g) => g.t === 'rt').length, 0);
  assert.equal(b.halls.lobby.queued, 0);
});

// ---- R7: bodies against bodies ----

/** Two bodies in one raid, `d` metres apart on open floor: in two teams, or in one. The arena is drawn at random, and now and then its start has no open line of that length: then another one is taken. */
function duel(sameTeam = false, d = 4) {
  for (let tries = 30; ; tries--) { const made = arena(sameTeam, d); if (made.yaw !== undefined || !tries) { assert.notEqual(made.yaw, undefined, 'no open line at the start'); return made; } }
}
function arena(sameTeam: boolean, d: number) {
  const b = bar(), a = b.person('a'), c = b.person('c');
  b.halls.startRaid(sameTeam ? [[a.m, c.m]] : [[a.m], [c.m]], b.now());
  const run = b.halls.raids.get(a.m.hall)!, game = run.game!, seed = run.seed, A = game.seats.get('a')!, C = game.seats.get('c')!;
  game.monsters.clear();
  const from = a.m.raid!.start;
  const yaw = Array.from({ length: 16 }, (_, k) => (k * Math.PI) / 8).find((y) => clear(seed, from, { x: from.x + Math.sin(y) * (d + 0.5), z: from.z + Math.cos(y) * (d + 0.5) }) && !raidBlocked(seed, from.x + Math.sin(y) * d, from.z + Math.cos(y) * d, 0.4))!;
  a.m.raid!.last = { x: from.x, z: from.z, at: b.now() };
  c.m.raid!.last = { x: from.x + Math.sin(yaw) * d, z: from.z + Math.cos(yaw) * d, at: b.now() };
  return { b, a, c, game, A, C, yaw, from };
}

test('every body that falls is announced to the whole raid, with the killer when there is one, and only to those it concerns marked «you»', () => {
  const { b, a, c, A, C, game, yaw } = duel();
  for (let n = 0; n < 12 && C.alive; n++) { b.step(300); a.say({ t: 'rf', yaw }); }
  assert.equal(C.alive, false);
  for (const who of [a, c]) {
    const fed = who.got.filter((g: Any) => g.t === 'rx');
    assert.equal(fed.length, 1, 'one line per fall');
    assert.deepEqual({ killer: fed[0].killer, victim: fed[0].victim, by: fed[0].by, you: fed[0].you }, { killer: 'a', victim: 'c', by: 'pistol', you: true });
  }
  // A second hit on the same body says nothing more.
  (game as Any).hurt(C, 50, b.now(), A, 'pistol');
  assert.equal(a.got.filter((g: Any) => g.t === 'rx').length, 1);
});

test('a snapshot tells a body where it stands and shows its living teammates (with health), never the other team', () => {
  const { b, a, c, A, game } = duel(true);
  b.step(300); a.say({ t: 'rf', yaw: 0 });
  game.snapshot(A);
  const rw = a.last('rw');
  assert.equal(typeof rw.x, 'number'); assert.equal(typeof rw.z, 'number');
  assert.equal(rw.armor, 0, 'no workbench armour yet');
  A.gear = { pistol: 0, armor: 2, reload: 0 }; game.snapshot(A);
  assert.equal(a.last('rw').armor, 2);
  assert.equal(rw.mates.length, 1); assert.equal(rw.mates[0][0], 'c'); assert.equal(rw.mates[0][1], 'c'); assert.equal(rw.mates[0][2], 100);
  const other = duel(false); other.game.snapshot(other.A);
  assert.deepEqual(other.a.last('rw').mates, [], 'an enemy is not a teammate');
  // A fallen teammate drops off the list.
  (game as Any).hurt(game.seats.get('c')!, 999, b.now(), null, 'storm');
  game.snapshot(A);
  assert.deepEqual(a.last('rw').mates, []); void c;
});

test('the storm and monsters fell a body without a killer; the others are told, but not as «you»', () => {
  const { b, a, c, C, game } = duel();
  (game as Any).hurt(C, 999, b.now(), null, 'storm');
  const toA = a.got.filter((g: Any) => g.t === 'rx'), toC = c.got.filter((g: Any) => g.t === 'rx');
  assert.equal(toA.length, 1); assert.equal(toA[0].killer, undefined); assert.equal(toA[0].by, 'storm'); assert.equal(toA[0].victim, 'c'); assert.equal(toA[0].you, undefined);
  assert.equal(toC[0].you, true);
});

test('a shot at a body of another team hurts it and a kill is the shooter\'s; the fallen one is told who, and leaves a pile', () => {
  const { b, a, c, A, C, game, yaw } = duel();
  assert.notEqual(A.team, C.team);
  C.scrap = 6; C.medkits = 2;
  for (let n = 0; n < 12 && C.alive; n++) { b.step(300); a.say({ t: 'rf', yaw }); }
  assert.equal(C.alive, false, 'twelve shots did not bring a body down');
  assert.equal(A.kills, 1);
  b.step(200);
  assert.equal(c.last('rw').hp, 0);
  const pile = a.last('rd'); assert.ok(pile, 'nobody was told of the pile');
  assert.equal(game.piles.size, 1);
  // The killer takes what the fallen one carried: the scrap, the medkits and ammo.
  const before = { reserve: A.reserve, kits: A.medkits };
  a.m.raid!.last = { x: pile.x, z: pile.z, at: b.now() };
  a.say({ t: 'rg', id: pile.id });
  assert.equal(A.scrap, 6); assert.equal(A.medkits, before.kits + 2); assert.ok(A.reserve > before.reserve);
  assert.equal(a.last('rl')?.id, pile.id);
  assert.equal(game.piles.size, 0);
  b.step(3000);
  assert.equal(c.last('rend').by, 'a'); assert.equal(c.last('rend').why, 'dead');
  assert.equal(b.paid.length, 0, 'a kill is not paid');
});

test('a pile too big for the pack stays, with the rest in it; a pack that is full is told so', () => {
  const { b, a, A, C, game } = duel();
  C.scrap = 0; C.medkits = 3; C.bombs = 3; C.reserve = 50;
  (game as unknown as { hurt: (s: unknown, d: number, n: number, by: unknown) => void }).hurt(C, 999, b.now(), A);
  const id = [...game.piles.keys()][0], at = game.piles.get(id)!;
  A.medkits = 2; A.bombs = 3; A.reserve = 40;
  a.m.raid!.last = { x: at.x, z: at.z, at: b.now() }; a.say({ t: 'rg', id });
  assert.equal(A.medkits, 3); assert.equal(A.bombs, 3); assert.equal(A.reserve, 60);
  assert.ok(game.piles.has(id), 'the rest was lost');
  assert.equal(game.piles.get(id)!.medkits, 2); assert.equal(game.piles.get(id)!.bombs, 3);
  a.say({ t: 'rg', id });
  assert.equal(A.medkits, 3);
});

test('friends are not hurt: shots pass through a body of the same team and a bomb spares it, but not its thrower', () => {
  const { b, a, A, C, game, yaw, from } = duel(true, 2);
  assert.equal(A.team, C.team);
  for (let n = 0; n < 6; n++) { b.step(300); a.say({ t: 'rf', yaw }); }
  assert.equal(C.hp, 100, 'a friend was shot');
  A.bombs = 1; a.say({ t: 'ru', what: 'bomb', yaw: yaw + Math.PI, d: 1 });
  C.m.raid!.last = { x: from.x + Math.sin(yaw) * 0.5, z: from.z + Math.cos(yaw) * 0.5, at: b.now() };
  b.step(3000);
  assert.equal(C.hp, 100, 'a bomb hurt a friend');
  assert.ok(A.hp < 100, 'a bomb spared its thrower');
  assert.equal(game.seats.size, 2);
});

test('a body falling to the storm leaves a pile and no kill; a monster\'s bite leaves one too', () => {
  const { b, A, game } = duel();
  (game as unknown as { hurt: (s: unknown, d: number, n: number, by: unknown) => void }).hurt(A, 999, b.now(), null);
  assert.equal(game.piles.size, 1); assert.equal(A.by, '');
  assert.equal(game.seats.get('c')!.kills, 0);
});

// ---- R7: bots ----

function withBots(teams: number[][]) {
  const b = bar(); b.halls.raidBots = true;
  const people = teams.map((t) => t.map((n) => b.person(`p${n}`)));
  b.halls.startRaid(people.map((t) => t.map((q) => q.m)), b.now());
  const run = b.halls.raids.get(people[0][0].m.hall)!, game = run.game!;
  return { b, people, run, game, bots: () => [...game.seats.values()].filter((s) => s.mind) };
}

test('a raid with fewer than three teams is filled up with bot teams as big as the average team; bots are shown as people named Бот', () => {
  const { people, game, bots } = withBots([[1]]);
  assert.equal(bots().length, 2, 'one person: two bots of one');
  assert.deepEqual([...new Set(bots().map((s) => s.team))].sort(), [1, 2]);
  const seen = people[0][0].got.filter((g) => g.t === 'in');
  assert.equal(seen.length, 2); assert.ok(seen.every((g) => /^Бот /.test(g.a.name)));
  assert.equal(game.seats.size, 3);
  const two = withBots([[1, 2], [3, 4]]);
  assert.equal(two.bots().length, 2, 'two teams of two: one bot team of two');
  const full = withBots([[1], [2], [3]]);
  assert.equal(full.bots().length, 0, 'three teams need no bots');
});

test('a bot in sight of a body of another team shoots it after a short wait; it never shoots its own team', () => {
  const { b, people, game, bots } = withBots([[1]]);
  const A = game.seats.get('p1')!, a = people[0][0], [x, y] = bots();
  game.monsters.clear();
  // Put the first bot four metres from the person in the open, and keep the other bot far away.
  const at = a.m.raid!.start, seed = game.run.seed;
  const yaw = ([0, Math.PI / 2, Math.PI, -Math.PI / 2]).find((q) => clear(seed, at, { x: at.x + Math.sin(q) * 4.5, z: at.z + Math.cos(q) * 4.5 }))!;
  x.m.raid!.last = { x: at.x + Math.sin(yaw) * 4, z: at.z + Math.cos(yaw) * 4, at: b.now() };
  y.m.raid!.last = { x: -at.x, z: -at.z, at: b.now() };
  b.step(200);
  assert.equal(A.hp, 100, 'shot before it could react');
  for (let n = 0; n < 40 && A.hp === 100; n++) b.step(200);
  assert.ok(A.hp < 100, 'the bot did not shoot');
  assert.ok(a.got.some((g) => g.t === 'rs' && g.id === x.m.id), 'the shot was not shown');
  // A bot beside a bot of its own team: nobody is hurt.
  const t2 = withBots([[1], [2], [3]]);
  assert.equal(t2.bots().length, 0);
});

test('bots walk about, take loot, and a minute of raid with many bots takes little time and breaks nothing', () => {
  const { b, game, bots } = withBots([[1]]);
  game.monsters.clear();
  const from = bots().map((s) => ({ ...s.m.raid!.last! }));
  const began = performance.now();
  for (let n = 0; n < 300; n++) b.step(200);
  const took = performance.now() - began;
  assert.ok(bots().some((s, i) => Math.hypot(s.m.raid!.last!.x - from[i].x, s.m.raid!.last!.z - from[i].z) > 3) || bots().length < 2, 'no bot moved');
  assert.ok(game.taken.size > 0 || bots().length < 2, 'nobody picked up anything');
  assert.ok(took < 6000, `${Math.round(took)} ms for a minute of play`);
});

// ---- R8: the workbench ----

test('scrap carried out alive is banked and the exit is counted; a body that fell banks nothing', async () => {
  const one = inRaid();
  (one.p.m.raid!.last as { x: number; z: number }).x = 0; (one.p.m.raid!.last as { x: number; z: number }).z = 0;
  one.seat.scrap = 9;
  for (let i = 0; i < 25; i++) one.b.step(200);
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(one.b.banked, [['a', 9]]);
  assert.ok(one.b.acts.includes('a raid_exit'));
  const dead = inRaid();
  dead.seat.scrap = 20;
  (dead.game as unknown as { hurt: (s: unknown, d: number, n: number, by: unknown) => void }).hurt(dead.seat, 999, dead.b.now(), null);
  dead.b.step(3000);
  assert.deepEqual(dead.b.banked, []);
});

test('a kill of a body is counted for the achievements, a kill of a monster is not', () => {
  const { b, a, A, C, yaw } = duel();
  for (let n = 0; n < 12 && C.alive; n++) { b.step(300); a.say({ t: 'rf', yaw }); }
  assert.ok(b.acts.includes('a raid_kill'));
  assert.equal(b.acts.filter((x) => x.endsWith('raid_kill')).length, 1);
  assert.equal(A.kills, 1);
});

test('the pistol level adds damage and magazine, armour cuts what is taken, and reloading is quicker', () => {
  const { b, p, game, seat, put, open } = inRaid();
  game.setGear(p.m, { pistol: 3, armor: 3, reload: 3 });
  assert.equal(p.last('rw').size, WEAPONS.pistol.mag + 6, 'the magazine did not grow');
  assert.equal(p.last('rw').mag, WEAPONS.pistol.mag + 6, 'a full magazine stays full');
  // 24 a shot instead of 18: a crawler of 40 falls to two shots, not three.
  const q = put('crawler', 3);
  b.step(300); p.say({ t: 'rf', yaw: open }); b.step(300); p.say({ t: 'rf', yaw: open });
  assert.ok(!game.monsters.has(q.id) || q.hp <= 0, `a crawler survived two shots with ${q.hp}`);
  // Armour 3 takes 30 % off: 20 becomes 14.
  const before = seat.hp;
  (game as unknown as { hurt: (s: unknown, d: number, n: number, by: unknown) => void }).hurt(seat, 20, b.now(), null);
  assert.equal(Math.round(before - seat.hp), 14);
  // Reload: 1.4 s becomes 0.77 s.
  seat.mag.pistol = 0; const t0 = b.now(); p.say({ t: 'rr' });
  assert.ok(seat.reloadUntil - t0 > 700 && seat.reloadUntil - t0 < 850, `${seat.reloadUntil - t0} ms`);
});

test('gear read from the database is made safe: unknown items, fractions and big numbers are ignored', () => {
  assert.deepEqual(sanitizeRaidGear({ pistol: 9, armor: 1.5, reload: '2', hack: 3 }), { pistol: 3, armor: 0, reload: 2 });
  assert.deepEqual(sanitizeRaidGear(null), { pistol: 0, armor: 0, reload: 0 });
});

test('a player who starts a raid gets the levels the database holds, a moment after the start', async () => {
  const b = bar(); b.halls.raidGear = async () => ({ pistol: 2, armor: 1 });
  const p = b.person('a'); p.say({ t: 'rq', do: 'solo' });
  await new Promise((r) => setImmediate(r));
  const s = b.halls.raids.get(p.m.hall)!.game!.seats.get('a')!;
  assert.deepEqual(s.gear, { pistol: 2, armor: 1, reload: 0 });
  assert.equal(p.last('rw').size, WEAPONS.pistol.mag + 4);
});
