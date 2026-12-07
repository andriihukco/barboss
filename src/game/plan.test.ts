import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { BASE, GAMES_PROPS, SEATS, STATIONS, TABLES, applyPlan, checkPlan, planItems, sanitizePlan, zoneOf, PODIUM, podiumY } from './layout';
import { EMPTY_PLAN, type PlanConfig } from './plan-types';

afterEach(() => applyPlan(EMPTY_PLAN));
const plan = (patch: Partial<PlanConfig>): PlanConfig => ({ ...EMPTY_PLAN, ...patch });
const pool = BASE.find((b) => b.model === 'pool-table' && b.group === 'games')!;

test('the built-in layout is a valid plan', () => {
  assert.deepEqual(checkPlan().problems, []);
  assert.equal(sanitizePlan(EMPTY_PLAN).added.length, 0);
});
test('a machine takes its station along when it is moved and turned', () => {
  const before = STATIONS.find((s) => s.id === 'pool1')!, from = { ...before.spot };
  applyPlan(plan({ moved: { [pool.id]: { x: pool.x + 1, z: pool.z + 0.5, yaw: Math.PI / 2 } } }));
  const after = STATIONS.find((s) => s.id === 'pool1')!;
  assert.ok(Math.abs(after.box[0] - (pool.x + 1)) < 1e-6 && Math.abs(after.box[2] - (pool.z + 0.5)) < 1e-6);
  assert.ok(Math.hypot(after.spot.x - (pool.x + 1), after.spot.z - (pool.z + 0.5)) - Math.hypot(from.x - pool.x, from.z - pool.z) < 1e-6, 'the player still stands as far from the table');
  assert.ok(after.box[3] < after.box[5], 'a table turned a quarter has its long side along z');
  assert.deepEqual(checkPlan().problems, []);
});
test('a deleted machine cannot be played', () => {
  applyPlan(plan({ removed: [pool.id] }));
  assert.equal(STATIONS.find((s) => s.id === 'pool1')!.stage, 99);
  assert.ok(!GAMES_PROPS.some((p) => p.x === pool.x && p.z === pool.z));
});
test('added chairs and tables become seats and stations', () => {
  const seats = SEATS.length, tables = TABLES.length;
  applyPlan(plan({ added: [{ id: 'n1', model: 'bistro-chair', x: 2, z: 2, yaw: 0 }, { id: 'n2', model: 'bistro-table', x: 3, z: 3.6, yaw: 0 }] }));
  assert.equal(SEATS.length, seats + 1);
  assert.equal(TABLES.length, tables + 1);
  assert.ok(STATIONS.some((s) => s.id === `table${tables}`));
});
test('a wall of pianos that shuts the guests out is caught', () => {
  applyPlan(plan({ added: Array.from({ length: 9 }, (_, i) => ({ id: `n${i}`, model: 'grand-piano', x: 4.3 + (i - 4) * 1.4, z: 3.9, yaw: 0 })) }));
  assert.ok(checkPlan().problems.length > 0);
});
test('furniture outside the rooms is caught', () => {
  assert.equal(zoneOf(0, 0)?.group, 'hall');
  assert.equal(zoneOf(0, 20), null);
  applyPlan(plan({ added: [{ id: 'n1', model: 'armchair', x: 0, z: 20, yaw: 0 }] }));
  assert.equal(checkPlan().outside.length, 1);
});
test('a bad plan is refused', () => {
  const bar = BASE.find((b) => b.model === 'bar-counter')!;
  for (const bad of [null, { ...EMPTY_PLAN, removed: [bar.id] }, { ...EMPTY_PLAN, removed: ['nope'] }, { ...EMPTY_PLAN, added: [{ id: 'n1', model: 'secret', x: 0, z: 0, yaw: 0 }] },
    { ...EMPTY_PLAN, added: [{ id: 'n1', model: 'armchair', x: 999, z: 0, yaw: 0 }] }, { ...EMPTY_PLAN, swapped: { [pool.id]: 'armchair' } }, { ...EMPTY_PLAN, doors: { nowhere: 'wood' } }, { ...EMPTY_PLAN, doors: { games: 'gold' } }]) {
    assert.throws(() => sanitizePlan(bad), /bad_plan/);
  }
  assert.deepEqual(sanitizePlan({ ...EMPTY_PLAN, doors: { games: 'glass', scullery: 'open' } }).doors, { games: 'glass' });
  assert.ok(planItems().every((i) => i.id));
});
test('every grand piano, built-in or added, can be played from in front of its keys', () => {
  const piano = BASE.find((b) => b.model === 'grand-piano')!;
  assert.ok(STATIONS.some((s) => s.id === 'piano0' && s.actions[0][0] === 'piano'));
  applyPlan(plan({ added: [{ id: 'n1', model: 'grand-piano', x: 2, z: 0, yaw: 0 }], moved: { [piano.id]: { x: piano.x, z: piano.z, yaw: -Math.PI / 2 } } }));
  const pianos = STATIONS.filter((s) => s.id.startsWith('piano'));
  assert.equal(pianos.length, 2);
  const added = pianos.find((s) => Math.abs(s.box[0] - 2) < 1e-6)!;
  assert.ok(Math.abs(added.spot.z - 1.55) < 1e-6 && Math.abs(added.spot.yaw - Math.PI) < 1e-6, 'a piano at yaw 0 is played from the +z side, facing back');
  applyPlan(plan({ removed: [piano.id] }));
  assert.equal(STATIONS.filter((s) => s.id.startsWith('piano')).length, 0);
});

test('every bar keeps a music machine in the hall and one in the games room, even if a saved plan removes them', () => {
  const boxes = BASE.filter((b) => b.model === 'music-box');
  assert.deepEqual(boxes.map((b) => b.group).sort(), ['games', 'hall']);
  const clean = sanitizePlan(plan({ removed: boxes.map((b) => b.id) }));
  assert.deepEqual(clean.removed, []);
  applyPlan(clean);
  assert.equal(planItems().filter((i) => i.model === 'music-box').length, 2);
  assert.ok(STATIONS.some((s) => s.id === 'music' && s.stage === 0) && STATIONS.some((s) => s.id === 'music2' && s.stage === 0));
});

test('the stage is raised, and the DJ stands on it behind the singer', () => {
  assert.equal(podiumY(PODIUM.x0 + 0.5, 1), PODIUM.h);
  assert.equal(podiumY(3, 1), 0);
  const dj = planItems().find((i) => i.model === 'dj-booth')!;
  assert.ok(dj.x > 5.45 && podiumY(dj.x, dj.z) === PODIUM.h);
});

test('a new player room starts from a layout the server accepts', async () => {
  const { STARTER, sanitizeRoom } = await import('./room');
  const { DEFAULT_INTERIOR_CONFIG } = await import('./interior-style');
  assert.doesNotThrow(() => sanitizeRoom(STARTER, DEFAULT_INTERIOR_CONFIG.floors.upper));
});
