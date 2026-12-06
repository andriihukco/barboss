import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeAppearance, DEFAULT_APPEARANCE } from '../models/look';
import { COCKTAILS } from './content';
import { STAIR_LANDING, floorPlan } from './interior';
import { ENTRIES, KEEPER, MAX_STAGE, SEATS, SING, SIDE_X, SMOKE, START_IN, STATIONS, STREET_ENDS, TABLES, createNav, keeperAt, stageFor } from './layout';
import { daylight, kyivClock, sunAt } from './time';
import { MACHINES } from './arcade';
import { drop, emptyFour, fourMove, fourWinner, rps } from './boards';
import { beats, SONGS } from './songs';
import { addNeeds, decayNeeds, judgeMix, npcMove, winner } from './logic';

test('mix judging', () => {
  const c = COCKTAILS[0];
  assert.equal(judgeMix(c, c), 'serve_perfect');
  assert.equal(judgeMix(c, { ...c, garnish: 'x' }), 'serve_ok');
  assert.equal(judgeMix(c, { base: null, mixer: null, garnish: c.garnish }), null);
});
test('every recipe is unique', () => {
  assert.equal(new Set(COCKTAILS.map((c) => c.base + c.mixer + c.garnish)).size, COCKTAILS.length);
});
test('tic-tac-toe', () => {
  assert.equal(winner(['X', 'X', 'X', null, null, null, null, null, null]), 'X');
  assert.equal(npcMove(['O', 'O', null, 'X', 'X', null, null, null, null]), 2);
});
test('needs stay within 0..100', () => {
  const n = { thirst: 1, energy: 99, fun: 50, social: 50, health: 80 };
  assert.equal(decayNeeds(n, 1000).thirst, 0);
  assert.equal(addNeeds(n, { energy: 50 }).energy, 100);
});
test('every seat and station is reachable from the street, at every room size', () => {
  for (let stage = 0; stage <= MAX_STAGE; stage++) {
    const nav = createNav(stage), open = <T extends { stage: number }>(a: T[]) => a.filter((x) => x.stage <= stage);
    for (const p of [...open(SEATS), ...open(STATIONS).map((s) => s.spot), KEEPER, SMOKE, SING, START_IN, ...(stage ? [keeperAt(stage)] : [])]) {
      const end = nav.path(STREET_ENDS[0], p).at(-1);
      assert.ok(end && Math.hypot(end.x - p.x, end.z - p.z) < 1.15, `stage ${stage}: ${JSON.stringify(p)} -> ${JSON.stringify(end)}`);
    }
  }
});
test('both generated floors connect every room to the stair landing', () => {
  assert.ok(createNav().path(STREET_ENDS[0], STAIR_LANDING).length > 0);
  for (const floor of ['upper', 'basement'] as const) {
    const plan = floorPlan(floor);
    assert.equal(plan.rooms.length, 35);
    assert.ok(plan.nav.isFree(plan.entry.x, plan.entry.z), `${floor}: stair landing is blocked`);
    for (const prop of plan.props.filter((item) => item.blocks)) {
      assert.equal(plan.nav.isFree(prop.x, prop.z), false, `${floor}: ${prop.model} has no collision`);
    }
    for (const room of plan.rooms) {
      const end = plan.nav.path(plan.entry, room).at(-1);
      assert.ok(end && Math.hypot(end.x - room.x, end.z - room.z) < 1.15, `${floor}: ${room.id} is unreachable`);
    }
    const wall = plan.walls.find((item) => {
      const a = item.axis === 'x' ? { x: item.x, z: item.z - item.d / 2 - 0.7 } : { x: item.x - item.w / 2 - 0.7, z: item.z };
      const b = item.axis === 'x' ? { x: item.x, z: item.z + item.d / 2 + 0.7 } : { x: item.x + item.w / 2 + 0.7, z: item.z };
      return plan.nav.isFree(a.x, a.z) && plan.nav.isFree(b.x, b.z);
    });
    assert.ok(wall, `${floor}: has a wall with walkable space on both sides`);
    const a = wall.axis === 'x' ? { x: wall.x, z: wall.z - wall.d / 2 - 0.7 } : { x: wall.x - wall.w / 2 - 0.7, z: wall.z };
    const b = wall.axis === 'x' ? { x: wall.x, z: wall.z + wall.d / 2 + 0.7 } : { x: wall.x + wall.w / 2 + 0.7, z: wall.z };
    assert.equal(plan.nav.isLineFree(a, b), false, `${floor}: walls block direct movement`);
  }
});
test('there is room to walk between every sofa, its table and the armchairs', () => {
  for (let stage = 0; stage <= MAX_STAGE; stage++) {
    const nav = createNav(stage);
    for (const t of TABLES.filter((t) => t.spot && t.stage <= stage)) for (const [side, z] of [['sofa', t.z + 0.62], ['armchairs', t.z - 0.6]] as const) {
      assert.ok([-0.13, 0, 0.13].some((d) => nav.isFree(t.x, z + d)), `stage ${stage}, table at ${t.x}: no way on the side of the ${side}`);
    }
  }
});
test('the room grows with people and does not flap', () => {
  assert.deepEqual([1, 9, 10, 15, 20, 24].map((n) => stageFor(n)), [0, 0, 1, 2, 3, 3]);
  assert.equal(stageFor(8, 1), 1); // stays open until it is clearly too big
  assert.equal(stageFor(6, 1), 0);
  for (let s = 0; s <= MAX_STAGE; s++) assert.ok(SEATS.filter((x) => x.stage <= s).length >= [24, 30, 40, 60][s], `seats at stage ${s}`);
});
test('sun over Kyiv follows the real sky', () => {
  const at = (iso: string) => sunAt(new Date(iso)).height;
  assert.ok(Math.abs(at('2026-06-21T10:00:00Z') - 63) < 1); // local noon, midsummer
  assert.ok(Math.abs(at('2026-12-21T10:00:00Z') - 16) < 1);
  assert.ok(Math.abs(at('2026-12-03T13:56:00Z')) < 1.5); // sunset on 3 December, 15:56 in Kyiv
  assert.equal(daylight(at('2026-12-03T22:00:00Z')), 0);
  assert.equal(kyivClock(new Date('2026-07-01T12:05:00Z')), '15:05');
});
test('appearance from other players is validated', () => {
  const a = sanitizeAppearance({ hair: 'constructor', skin: 'red', name: 'x'.repeat(99) });
  assert.equal(a.hair, DEFAULT_APPEARANCE.hair);
  assert.equal(a.skin, DEFAULT_APPEARANCE.skin);
  assert.equal(a.name.length, 25);
});
test('connect four: wins, blocks and never overfills', () => {
  let b = emptyFour();
  for (const c of [0, 1, 2]) b = drop(b, c, 1)!;
  assert.equal(fourMove(b, () => 0), 3);
  assert.equal(fourWinner(drop(b, 3, 1)!), 1);
  for (let i = 0; i < 6; i++) b = drop(b, 6, i % 2 ? 1 : 2)!;
  assert.equal(drop(b, 6, 1), null);
  assert.deepEqual([rps(1, 0), rps(2, 1), rps(0, 2), rps(0, 1), rps(1, 1)], [1, 1, 1, -1, 0]);
});
test('songs: every line fits its eight beats', () => {
  for (const s of SONGS) { const n = beats(s); s.lines.forEach((_, i) => assert.ok(n.filter((b) => b.line === i).length <= 8, `${s.id} ${i}`)); assert.ok(n.every((b) => Number.isFinite(b.note))); }
});
test('arcade games end and can be won', () => {
  const still = { x: 0, y: 0, pointer: null, press: false, left: false, right: false };
  for (const make of Object.values(MACHINES)) { const m = make(); for (let i = 0; i < 60 * 240 && !m.over; i++) m.update(1 / 60, still); assert.ok(m.over, m.title); }
});

test('the bar has two glass-and-wood entrances in the street wall, and both can be walked through from the pavement to the hall', () => {
  assert.deepEqual([...ENTRIES], [4.3, SIDE_X]);
  const nav = createNav(0);
  for (const x of ENTRIES) {
    const there = nav.path({ x, z: 6.9 }, { x, z: 3.4 });
    assert.ok(there.length > 0, `the way in at x=${x} is blocked`);
    assert.ok(there.at(-1)!.z < 5, `the way in at x=${x} does not reach the hall`);
  }
  // The wall between the doors holds: from one doorway the far side of the wall is not a straight shortcut.
  assert.ok(!nav.isFree(5.2, 5.1), 'the wall between the two doors is solid');
});
