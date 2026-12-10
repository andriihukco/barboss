import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CELL, cellAt, cellCenter, doorsOf } from '../maze';
import { EXIT, MIN_ROOMS, connected, arenaRooms, freePoint, inArena, key, onExit, raidBlocked, raidSeed, raidWalls, reachable, safeRadius, spawns, stormHit } from './arena';
import { allLoot, lootById, lootIn } from './loot';
import { allMonsters, stepMonster, type Body, type Monster } from './monsters';
import { newMind, pathTo, think, type BotSelf } from './bots';
import { BOMB, BOT, MONSTERS, RAID, WEAPONS } from './rules';
import { blast, clear, damageAt, fire, ray, rayCircle, rayRect } from './shoot';

const SEEDS = Array.from({ length: 40 }, (_, n) => raidSeed(n + 1));
const R = RAID.radius;

test('a raid seed builds the same arena every time, and different raids differ', () => {
  assert.equal(raidSeed(7), raidSeed(7));
  assert.notEqual(raidSeed(7), raidSeed(8));
  const a = allLoot(SEEDS[0]), b = allLoot(SEEDS[0]);
  assert.deepEqual(a, b);
  assert.notDeepEqual(allLoot(SEEDS[0]), allLoot(SEEDS[1]));
  assert.deepEqual(allMonsters(SEEDS[0]), allMonsters(SEEDS[0]));
});

test('the arena is 9 by 9 rooms and nothing leaves it: every doorway on the rim is walled up', () => {
  assert.equal(arenaRooms().length, (2 * R + 1) ** 2);
  assert.ok(inArena({ i: R, j: -R }) && !inArena({ i: R + 1, j: 0 }));
  for (const seed of SEEDS.slice(0, 10)) {
    for (const c of arenaRooms()) {
      const o = doorsOf(seed, c), { x, z } = cellCenter(c);
      if (c.j === -R && o.n) assert.ok(raidBlocked(seed, x, z - CELL / 2, 0), `north door of ${key(c)} is open`);
      if (c.j === R && o.s) assert.ok(raidBlocked(seed, x, z + CELL / 2, 0));
      if (c.i === -R && o.w) assert.ok(raidBlocked(seed, x - CELL / 2, z, 0));
      if (c.i === R && o.e) assert.ok(raidBlocked(seed, x + CELL / 2, z, 0));
    }
  }
  assert.ok(raidBlocked(SEEDS[0], (R + 2) * CELL, 0), 'outside the arena is solid');
});

test('most rooms can be walked to, the exit room always, and four different team starts are on free ground', () => {
  for (const seed of SEEDS) {
    const ok = reachable(seed);
    assert.ok(ok.has(key({ i: 0, j: 0 })));
    assert.ok(ok.size >= MIN_ROOMS, `only ${ok.size} of 81 rooms reachable for seed ${seed}`);
    const s = spawns(seed);
    assert.equal(s.length, 4);
    for (const p of s) { assert.ok(!raidBlocked(seed, p.x, p.z, 0.35), 'a start is inside something'); assert.ok(ok.has(key(cellAt(p.x, p.z)))); assert.ok(connected(seed, p.x, p.z), 'a start cannot walk to the exit'); }
    assert.equal(new Set(s.map((p) => key(cellAt(p.x, p.z)))).size, 4, 'two teams start in one room');
    assert.ok(!raidBlocked(seed, EXIT.x, EXIT.z, 0.5), 'the exit plate is covered');
  }
  assert.ok(onExit({ x: 0.5, z: 0.5 }) && !onExit({ x: 3, z: 0 }));
});

test('a ray stops at a wall; a target behind it is not hit, one in front is', () => {
  const seed = SEEDS[0];
  // Find a room whose north wall is whole, and stand just inside it.
  const c = arenaRooms().find((r) => !doorsOf(seed, r).n && r.j > -R + 1 && reachable(seed).has(key(r)))!, { x, z } = cellCenter(c);
  const from = { x, z: z - 2 };
  const behind = { id: 'b', x, z: z - CELL / 2 - 1.5, r: 0.4 }, front = { id: 'f', x, z: z - 2.6, r: 0.4 };
  assert.equal(ray(seed, from, Math.PI, 20, [behind]).hit, null, 'a shot went through a wall');
  // Yaw 0 is +z, so a ray at yaw PI goes north (-z).
  const shot = ray(seed, from, Math.PI, 20, [front, behind]);
  assert.equal(shot.hit?.id, 'f');
  assert.ok(shot.wall < 2, 'the wall is about 1 m ahead');
  assert.equal(clear(seed, from, behind), false);
  assert.equal(clear(seed, from, { x, z: z - 2.5 }), true);
});

test('the nearer target takes the shot, and a shot that misses sideways hits nothing', () => {
  const seed = SEEDS[2], c = { i: 0, j: 0 }, { x, z } = cellCenter(c), from = { x: x - 1.5, z };
  const near = { id: 'near', x: x - 0.5, z, r: 0.35 }, far = { id: 'far', x: x + 1, z, r: 0.35 };
  assert.equal(ray(seed, from, Math.PI / 2, 10, [far, near]).hit?.id, 'near');
  assert.equal(ray(seed, from, 0, 10, [near, far]).hit, null);
  assert.equal(rayCircle({ x: 0, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -3 }, 0.5), null, 'a circle behind the shooter');
  assert.equal(rayRect({ x: 0, z: -5 }, { x: 0, z: 1 }, { x: 0, z: 0, w: 1, d: 1 }), 4.5);
});

test('damage falls with distance: full up close, a third at the range, nothing beyond', () => {
  const p = WEAPONS.pistol;
  assert.equal(damageAt(p, 1), p.damage);
  assert.equal(damageAt(p, p.near), p.damage);
  assert.equal(damageAt(p, p.range), Math.round(p.damage / 3));
  assert.equal(damageAt(p, p.range + 0.1), 0);
  assert.ok(damageAt(p, 17) < damageAt(p, 11));
});

test('a pistol shot with no spread hits for its damage; a shotgun is deadly close and weak far away', () => {
  const seed = SEEDS[2], { x, z } = cellCenter({ i: 0, j: 0 }), from = { x: x - 1.5, z };
  const t = { id: 't', x: x + 0.5, z, r: 0.35 };
  const steady = () => 0.5;
  const one = fire(seed, WEAPONS.pistol, from, Math.PI / 2, [t], steady);
  assert.equal(one.damage.get('t'), WEAPONS.pistol.damage);
  // With the real spread, a shotgun at 2 m lands most pellets and at 13.5 m very few; an average over many shots, from a fixed random stream.
  let seedN = 12345;
  const rnd = () => ((seedN = (Math.imul(seedN, 1103515245) + 12345) >>> 0) / 4294967296);
  const avg = (d: number) => { let sum = 0; for (let i = 0; i < 300; i++) sum += fire(seed, WEAPONS.shotgun, from, Math.PI / 2, [{ id: 't', x: from.x + d, z, r: 0.4 }], rnd).damage.get('t') ?? 0; return sum / 300; };
  const close = avg(2), far = avg(13.5);
  assert.ok(close >= WEAPONS.shotgun.damage * WEAPONS.shotgun.pellets * 0.6, `close ${close}`);
  assert.ok(far < close * 0.35, `far ${far}, close ${close}`);
});

test('a bomb hurts the middle most, nothing at the radius, half through a wall', () => {
  const seed = SEEDS[0], c = arenaRooms().find((r) => !doorsOf(seed, r).e && r.i < R - 1 && reachable(seed).has(key(r)))!, { x, z } = cellCenter(c);
  const at = { x: x + CELL / 2 - 0.6, z };
  const here = { id: 'here', x: at.x - 0.05, z, r: 0.35 }, wall = { id: 'wall', x: x + CELL / 2 + 0.6, z, r: 0.35 }, off = { id: 'off', x: at.x - BOMB.radius - 1, z, r: 0.35 };
  const hurt = blast(seed, at, [here, wall, off]);
  assert.ok((hurt.get('here') ?? 0) >= BOMB.damage - 5);
  assert.ok(!hurt.has('off'));
  const through = hurt.get('wall') ?? 0;
  assert.ok(through > 0 && through <= BOMB.damage * BOMB.wall, `through the wall: ${through}`);
});

test('the loot is the seed\'s own: only reachable rooms, never the exit room, ids check out, no two things on one spot', () => {
  for (const seed of SEEDS.slice(0, 12)) {
    const ok = reachable(seed), all = allLoot(seed);
    assert.ok(all.length >= 25 && all.length <= 120, `${all.length} pieces of loot`);
    const kinds = new Set(all.map((l) => l.kind));
    for (const k of ['ammo', 'medkit', 'scrap', 'bomb'] as const) assert.ok(kinds.has(k), `no ${k} in the arena`);
    const spots = new Set<string>();
    for (const l of all) {
      assert.ok(ok.has(key(l.cell)));
      assert.ok(!(l.cell.i === 0 && l.cell.j === 0));
      assert.ok(!raidBlocked(seed, l.x, l.z, 0.3), 'loot inside furniture');
      assert.deepEqual(lootById(seed, l.id), l);
      assert.ok(!spots.has(`${l.x},${l.z}`)); spots.add(`${l.x},${l.z}`);
    }
  }
  assert.equal(lootById(SEEDS[0], '0,0,0'), null);
  assert.equal(lootById(SEEDS[0], '99,99,0'), null);
  assert.equal(lootById(SEEDS[0], 'nonsense'), null);
  assert.deepEqual(lootIn(SEEDS[0], { i: 40, j: 40 }), []);
});

test('monsters begin on free ground in reachable rooms, never by a team start, and one boss guards the exit', () => {
  for (const seed of SEEDS.slice(0, 12)) {
    const all = allMonsters(seed), starts = spawns(seed);
    assert.equal(all.filter((m) => m.kind === 'boss').length, 1);
    assert.ok(all.length >= 10 && all.length <= 70, `${all.length} monsters`);
    assert.equal(new Set(all.map((m) => m.id)).size, all.length, 'two monsters share an id');
    for (const m of all) {
      assert.ok(!raidBlocked(seed, m.x, m.z, MONSTERS[m.kind].radius * 0.9), `${m.id} begins in a wall`);
      for (const s of starts) assert.ok(Math.hypot(m.x - s.x, m.z - s.z) > CELL, `${m.id} begins by a team start`);
    }
  }
});

const body = (id: string, x: number, z: number): Body => ({ id, x, z, alive: true });
const crawler = (x: number, z: number): Monster => ({ id: 'c', kind: 'crawler', x, z, hp: MONSTERS.crawler.hp, cool: 0 });

test('a crawler goes for a player it sees and bites once per interval; it ignores one behind a wall or too far', () => {
  const seed = SEEDS[2], { x, z } = cellCenter({ i: 0, j: 0 });
  const m = crawler(x - 2.5, z), p = [body('p', x + 1, z)];
  const bites = [];
  for (let t = 0; t < 4; t += 0.2) bites.push(...stepMonster(seed, m, p, 0.2));
  assert.ok(m.x > x - 2.5, 'it did not move');
  assert.ok(bites.length >= 3 && bites.length <= 5, `${bites.length} bites in 4 s`);
  assert.ok(bites.every((b) => b.id === 'p' && b.damage === MONSTERS.crawler.damage));
  const far = crawler(x - 2.5, z);
  assert.deepEqual(stepMonster(seed, far, [body('far', x + 40, z)], 0.2), []);
  assert.equal(far.x, x - 2.5);
  // Dead players are not chased.
  const dead = crawler(x - 1, z);
  assert.deepEqual(stepMonster(seed, dead, [{ ...body('d', x, z), alive: false }], 0.2), []);
  // A wall between: no sight.
  const c = arenaRooms().find((r) => !doorsOf(seed, r).n && r.j > -R + 1 && reachable(seed).has(key(r)))!, o = cellCenter(c);
  const blind = crawler(o.x, o.z - 2);
  assert.deepEqual(stepMonster(seed, blind, [body('w', o.x, o.z - CELL / 2 - 1.5)], 0.2), []);
  assert.equal(blind.z, o.z - 2);
});

test('a spitter keeps its distance and hits from afar; monsters never walk into walls', () => {
  const seed = SEEDS[2], { x, z } = cellCenter({ i: 0, j: 0 }), info = MONSTERS.spitter;
  const s: Monster = { id: 's', kind: 'spitter', x, z, hp: info.hp, cool: 0 }, p = [body('p', x + 2.5, z)];
  let hits = 0;
  for (let t = 0; t < 5; t += 0.2) hits += stepMonster(seed, s, p, 0.2).length;
  assert.ok(hits >= 2, `${hits} spits`);
  assert.ok(Math.hypot(p[0].x - s.x, p[0].z - s.z) > 2.5, 'it came closer instead of backing off');
  // Whatever the monster does for a long time, it stays on free ground.
  for (const seedN of SEEDS.slice(0, 5)) {
    const m = allMonsters(seedN).find((q) => q.kind === 'crawler');
    if (!m) continue;
    const target = body('t', m.x + 6, m.z + 6);
    for (let t = 0; t < 30; t += 0.2) { target.x = Math.min(R * CELL, target.x); stepMonster(seedN, m, [target], 0.2); assert.ok(!raidBlocked(seedN, m.x, m.z, 0.1), 'a monster walked into a wall'); }
  }
});

test('the storm covers the arena at first and closes to the exit room; it hurts only outside the edge', () => {
  assert.ok(safeRadius(0) > (R + 0.5) * CELL * 1.3);
  assert.equal(stormHit({ x: 4 * CELL, z: 4 * CELL }, 0, 1), 0);
  assert.ok(safeRadius(RAID.stormTo) < 2 * CELL && safeRadius(RAID.stormTo) > CELL);
  assert.ok(safeRadius(6 * 60_000) < safeRadius(5 * 60_000));
  assert.equal(stormHit({ x: 4 * CELL, z: 4 * CELL }, RAID.stormTo, 2), RAID.stormDamage * 2);
  assert.equal(stormHit(EXIT, RAID.stormTo, 5), 0);
});

test('spare helpers: freePoint, raidWalls cache and a raid can be told apart from the open maze', () => {
  const seed = SEEDS[0];
  assert.equal(raidWalls(seed, { i: 1, j: 1 }), raidWalls(seed, { i: 1, j: 1 }), 'walls are cached');
  assert.ok(freePoint(seed, { i: 0, j: 0 }, 0.4));
  assert.equal(freePoint(seed, { i: 30, j: 30 }), null);
});

test('a move is allowed within the speed limit on free ground, and refused through a wall, too fast, outside, or from nowhere', async () => {
  const { checkMove } = await import('./move');
  const seed = SEEDS[3], start = spawns(seed)[0];
  assert.deepEqual(checkMove(seed, null, start, 1000, start), { ok: true });
  assert.deepEqual(checkMove(seed, null, { x: start.x + 20, z: start.z }, 1000, start), { ok: false, why: 'far' });
  assert.deepEqual(checkMove(seed, null, { x: NaN, z: 0 }, 1000, start), { ok: false, why: 'far' });
  // A room with a whole east wall: walking 4 m east from inside it goes through the wall.
  const c = arenaRooms().find((r) => !doorsOf(seed, r).e && r.i < R - 1 && reachable(seed).has(key(r)) && reachable(seed).has(key({ i: r.i + 1, j: r.j })))!, o = cellCenter(c);
  const from = { x: o.x + 2.5, z: o.z + 0.2, at: 1000 };
  assert.equal(raidBlocked(seed, from.x, from.z, 0.08), false);
  assert.deepEqual(checkMove(seed, from, { x: o.x + 3.8, z: o.z + 0.2 }, 1250, start), { ok: false, why: 'wall' });
  assert.equal((checkMove(seed, from, { x: o.x + 3.1, z: o.z + 0.2 }, 1250, start) as { why?: string }).why, 'wall');
  // Open ground: 1.5 m in 300 ms is a run (5 m/s); 6 m in 300 ms is not.
  const here = { x: -2, z: 2, at: 5000 };
  assert.deepEqual(checkMove(seed, here, { x: here.x + 1.5, z: here.z }, 5300, start), { ok: true });
  assert.deepEqual(checkMove(seed, { ...here, at: 5000 }, { x: here.x + 6, z: here.z }, 5300, start), { ok: false, why: 'fast' });
  // After a long quiet spell the limit is a 2-second walk, not the whole gap.
  assert.equal((checkMove(seed, { ...here, at: 0 }, { x: here.x + 30, z: here.z }, 60_000, start) as { why?: string }).why, 'fast');
  assert.equal((checkMove(seed, { x: (R + 1) * CELL, z: 0, at: 0 }, { x: (R + 1) * CELL, z: 0 }, 300, start) as { why?: string }).why, 'wall');
});

// ---- bots ----

test('a bot finds a way on foot from a start to the exit, in steps a body can take', () => {
  for (let n = 1; n <= 6; n++) {
    const seed = raidSeed(n * 977), s = spawns(seed)[1], p = pathTo(seed, s, { x: 0, z: 0 });
    assert.ok(p && p.length > 2, `no way from the start of seed ${seed}`);
    let at = s;
    for (const q of p) { assert.ok(Math.hypot(q.x - at.x, q.z - at.z) < 4, 'a leap in the way'); at = q; }
    assert.deepEqual(p.at(-1), { x: 0, z: 0 });
  }
});

const me = (seed: number, over: Partial<BotSelf> = {}): BotSelf => { const s = spawns(seed)[0]; return { ...s, hp: 100, mag: 12, reserve: 12, medkits: 0, bombs: 0, weapon: 'pistol', reloading: false, healing: false, ...over }; };
const fixed = () => 0.5;

test('a bot sees a foe in the open, waits its reaction time, then fires near the right way; a foe behind a wall is not seen', () => {
  const seed = raidSeed(3), self = me(seed), mind = newMind(self);
  const dir = [0, Math.PI / 2, Math.PI, -Math.PI / 2].find((y) => clear(seed, self, { x: self.x + Math.sin(y) * 6, z: self.z + Math.cos(y) * 6 }))!;
  const foe = { id: 'f', x: self.x + Math.sin(dir) * 5, z: self.z + Math.cos(dir) * 5 };
  const a = think(seed, mind, self, [foe], [], 10_000, 0.2, fixed);
  assert.equal(a.fire, null, 'fired at once');
  const b = think(seed, mind, self, [foe], [], 10_000 + BOT.react * 1000 + 1, 0.2, fixed);
  assert.ok(b.fire !== null && Math.abs(b.fire - dir) < 0.2, `aim ${b.fire} for ${dir}`);
  // Through a wall: no foe, so no shot.
  const wall = [0, Math.PI / 2, Math.PI, -Math.PI / 2].find((y) => !clear(seed, self, { x: self.x + Math.sin(y) * 6, z: self.z + Math.cos(y) * 6 }));
  if (wall !== undefined) {
    const behind = { id: 'g', x: self.x + Math.sin(wall) * 6, z: self.z + Math.cos(wall) * 6 };
    assert.equal(think(seed, newMind(self), self, [behind], [], 20_000, 0.2, fixed).fire, null);
  }
});

test('a hurt bot heals when nobody is in sight; an empty magazine is reloaded; loot in reach is taken, the nearest loot is walked to, and late in the raid the exit', () => {
  const seed = raidSeed(3), self = me(seed, { hp: BOT.hurt - 1, medkits: 1 });
  assert.equal(think(seed, newMind(self), self, [], [], 1000, 0.2, fixed).heal, true);
  assert.equal(think(seed, newMind(self), me(seed, { mag: 0 }), [], [], 1000, 0.2, fixed).reload, true);
  const hasLoot = me(seed), near = { id: 'l1', x: hasLoot.x + 0.4, z: hasLoot.z };
  assert.equal(think(seed, newMind(hasLoot), hasLoot, [], [near], 1000, 0.2, fixed).grab, 'l1');
  // The walk goes towards something it can reach, and after BOT.leave towards the exit whatever lies about.
  const mind = newMind(hasLoot), spot = arenaRooms().map((c) => freePoint(seed, c)).find((q) => q && Math.hypot(q.x - hasLoot.x, q.z - hasLoot.z) > 8 && Math.hypot(q.x - hasLoot.x, q.z - hasLoot.z) < 20)!, far = { id: 'l2', x: spot.x, z: spot.z };
  const a = think(seed, mind, hasLoot, [], [far], 1000, 0.2, fixed);
  assert.ok(a.walk, 'did not move'); assert.equal(mind.goal, 'l2');
  const late = newMind(hasLoot), l = think(seed, late, hasLoot, [], [{ id: 'l3', x: hasLoot.x + 3, z: hasLoot.z }], BOT.leave + 1, 0.2, fixed);
  assert.equal(late.goal, 'exit'); assert.ok(l.walk);
});

test('the item names on the first screen equal the ones in the rules', async () => {
  const { RAID_ITEM_NAMES } = await import('./names'), { ITEMS } = await import('./rules');
  assert.deepEqual(RAID_ITEM_NAMES, Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [k, v.name])));
});
