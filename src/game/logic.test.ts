import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeAppearance, DEFAULT_APPEARANCE } from '../models/look';
import { COCKTAILS } from './content';
import { STAIR_LANDING, floorPlan } from './interior';
import { ENTRIES, KEEPER, MAX_STAGE, SEATS, SING, SMOKE, START_IN, STATIONS, STREET_ENDS, TABLES, createNav, keeperAt, stageFor } from './layout';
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
  for (const shape of ['tall', 'wide'] as const) for (const make of Object.values(MACHINES)) { const m = make(shape); for (let i = 0; i < 60 * 240 && !m.over; i++) m.update(1 / 60, still); assert.ok(m.over, `${m.title} ${shape}`); const c = { fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {}, arc() {}, save() {}, restore() {}, translate() {}, rotate() {}, fillText() {}, createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }) } as unknown as CanvasRenderingContext2D; assert.doesNotThrow(() => m.draw(c), `${m.title} ${shape} draws`); }
});

test('the bar has one entrance in the street wall, and it can be walked through from the pavement to the hall', () => {
  assert.deepEqual([...ENTRIES], [4.3]);
  const nav = createNav(0);
  for (const x of ENTRIES) {
    const there = nav.path({ x, z: 6.9 }, { x, z: 3.4 });
    assert.ok(there.length > 0, `the way in at x=${x} is blocked`);
    assert.ok(there.at(-1)!.z < 5, `the way in at x=${x} does not reach the hall`);
  }
  assert.ok(!nav.isFree(5.2, 5.1), 'the street wall beside the door is solid');
});

test('the lights: people walk 16 s, everybody waits 4 s, cars go 17 s, amber 3 s, and a clock a second off never fines a walker', async () => {
  const { signalAt, redFor, CYCLE_MS, WALK_MS } = await import('./lights');
  assert.deepEqual([signalAt(0).walk, signalAt(0).cars], ['green', 'red']);
  assert.equal(signalAt(WALK_MS - 1000).walk, 'flash');
  assert.deepEqual([signalAt(WALK_MS + 1).walk, signalAt(WALK_MS + 1).cars], ['red', 'red']);
  assert.deepEqual([signalAt(WALK_MS + 4000).walk, signalAt(WALK_MS + 4000).cars], ['red', 'green']);
  assert.equal(signalAt(CYCLE_MS - 1000).cars, 'amber');
  assert.equal(signalAt(CYCLE_MS + 5).cars, 'red', 'the cycle repeats');
  assert.ok(!redFor(WALK_MS + 500), 'just after the green ended: not yet a fine');
  assert.ok(redFor(WALK_MS + 6000));
  assert.ok(!redFor(CYCLE_MS - 800), 'just before the green starts: not a fine');
});

test('cars stop 1.5 m before the zebra and the zebra is on the road, ending at the park', async () => {
  const { CROSSING, ROAD, stopLine, onZebra } = await import('./layout');
  assert.ok(stopLine(1) < CROSSING.x - CROSSING.w / 2 && stopLine(-1) > CROSSING.x + CROSSING.w / 2);
  assert.ok(CROSSING.z0 < ROAD.z0 && CROSSING.z1 > ROAD.z1, 'it runs onto both pavements');
  assert.ok(onZebra({ x: CROSSING.x, z: ROAD.mid }) && !onZebra({ x: CROSSING.x, z: CROSSING.z0 + 0.1 }) && !onZebra({ x: CROSSING.x + 3, z: ROAD.mid }));
});

test('the officer walks both pavements, crosses only on the people\'s green, and is near the zebra only part of the time', async () => {
  const { copAt, COP_SIGHT } = await import('./patrol');
  const { signalAt, CYCLE_MS } = await import('./lights');
  const { CROSSING, ROAD } = await import('./layout');
  let near = 0, n = 0, west = 0, far = 0, nearSide = 0, last = copAt(0);
  for (let ms = 0; ms < 2 * CYCLE_MS * 3; ms += 250) {
    const c = copAt(ms); n++;
    assert.ok(Math.hypot(c.x - last.x, c.z - last.z) < 0.6, 'he never jumps');
    if (c.z > ROAD.z0 + 0.4 && c.z < ROAD.z1 - 0.4) assert.notEqual(signalAt(ms).walk, 'red', `on the road at ${ms} ms against the red`);
    if (Math.hypot(c.x - CROSSING.x, c.z - ROAD.mid) < COP_SIGHT) near++;
    if (c.x < 0) west++;
    if (c.z >= ROAD.z1) far++; else if (c.z <= ROAD.z0) nearSide++;
    last = c;
  }
  assert.ok(near / n < 0.85 && west / n > 0.15 && far / n > 0.2 && nearSide / n > 0.2, 'he is not rooted at the crossing');
  assert.deepEqual(copAt(80000 + 1234), copAt(1234), 'the beat repeats every 80 s');
});
