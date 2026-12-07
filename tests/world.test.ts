import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { HOUSE_ADS } from '../src/game/content';
import { AD_SLOTS, ROAD, FAR, OUTSEATS, parkAt, BACKROOMS, LOOP, CAT_HOLE_POS, CAT_ROAM, HALF_D, PARK_BENCHES, PHARMACY_X, START_OUT, KEEPER, PROPS, SEATS, SINKS, STAFF_DOOR, START_IN, createNav, leftEdge, MAX_STAGE, STATIONS, GAMES_PROPS } from '../src/game/layout';
import { GAP, PETS, Trail, isPet, petName } from '../src/models/pets';
import { sanitizeAppearance } from '../src/models/look';
import type { Pack } from '../src/models/pack';
import { Traffic } from '../src/scene/traffic';
import { boardingOpen, busAt } from '../src/game/bus';

const list = JSON.parse(readFileSync(new URL('../scripts/models.json', import.meta.url), 'utf8'));
const models = new Set(Object.keys({ ...list.characters, ...list.assets }));

test('everything in the bar has a model to show', () => {
  for (const p of PROPS) assert.ok(models.has(p.model), p.model);
  for (const [id] of PETS) if (id) assert.ok(models.has(id), id);
});

test('ad places: unique, sized, and the street ones stand outside the hall', () => {
  assert.deepEqual(AD_SLOTS.map((s) => s.id), AD_SLOTS.map((_, i) => i + 1));
  assert.deepEqual(HOUSE_ADS.map((a) => a.slot), AD_SLOTS.map((s) => s.id), 'every place has a house ad to show until somebody pays');
  for (const s of AD_SLOTS) { assert.ok(s.at[4] > 0 && s.at[5] > 0, s.name); assert.ok(s.name.length > 3); }
  for (const id of [7, 8]) {
    const s = AD_SLOTS.find((x) => x.id === id)!;
    assert.ok(s.street && s.at[2] > HALF_D, s.name);
    for (const [, y, z] of [s.at, ...(s.also ?? [])]) { assert.ok(y > 0.4 && y < 3 && z > HALF_D); }
  }
  // The shelter's poster box is 1.2 x 1.7 m, the pillar's panel runs 0.55 to 2.45 m round a column of 0.6 m.
  assert.ok(AD_SLOTS[7].wrap! >= 0.6 && AD_SLOTS[7].at[1] + AD_SLOTS[7].at[5] / 2 <= 2.45 + 1e-9 && AD_SLOTS[7].at[1] - AD_SLOTS[7].at[5] / 2 >= 0.55 - 1e-9);
});

test('two people never share a seat', () => {
  for (const [i, a] of SEATS.entries()) for (const b of SEATS.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.4, `${JSON.stringify(a)} ${JSON.stringify(b)}`);
});

test('furniture stays inside the walls', () => {
  for (const p of PROPS) if (p.z < HALF_D) assert.ok(p.x > leftEdge(p.stage) && p.x < leftEdge(p.stage - 1 < 0 ? -2 : p.stage - 1), `${p.model} ${p.x} in section ${p.stage}`);
});

test('a pet steps only where its owner walked, and never overtakes', () => {
  const nav = createNav(MAX_STAGE), way = nav.path({ x: 3.9, z: 7.6 }, { x: -5, z: 0.5 }), trail = new Trail(), walked: { x: number; z: number }[] = [];
  let pet = { x: 3.9, z: 7.6 }, me = { ...pet };
  trail.reset(me);
  for (const to of way) {
    const d = Math.hypot(to.x - me.x, to.z - me.z), n = Math.ceil(d / 0.05), from = { ...me };
    for (let i = 1; i <= n; i++) {
      me = { x: from.x + ((to.x - from.x) * i) / n, z: from.z + ((to.z - from.z) * i) / n }; walked.push(me);
      assert.ok(trail.push(me));
      pet = trail.advance(pet, Math.max(0, trail.length(pet) - GAP));
      assert.ok(Math.min(...walked.map((w) => Math.hypot(w.x - pet.x, w.z - pet.z))) < 0.15, 'left the trail');
      assert.ok(trail.length(pet) <= GAP + 0.2, 'fell behind');
    }
  }
  assert.ok(Math.hypot(me.x - pet.x, me.z - pet.z) > 0.4, 'stands inside the owner');
  assert.equal(trail.push({ x: me.x + 9, z: me.z }), false, 'a jump starts a new trail');
});

test('the scullery and the staff door can be reached on foot at every size of the hall', () => {
  for (let s = 0; s <= MAX_STAGE; s++) for (const from of [START_IN, KEEPER]) for (const to of [...SINKS, STAFF_DOOR]) {
    const end = createNav(s).path(from, to).at(-1);
    assert.ok(end && Math.hypot(end.x - to.x, end.z - to.z) < 0.3, `stage ${s}: ${JSON.stringify(to)}`);
  }
  const nav = createNav(0);
  for (const b of BACKROOMS) assert.equal(nav.isFree(b.x0 - 0.1, b.z + 1), false, 'through the wall');
});

test('the park, its benches and the cat can be reached on foot', () => {
  const nav = createNav(0), corners = [-1, 1].flatMap((a) => [-1, 1].map((b) => ({ x: CAT_HOLE_POS.x + a * CAT_ROAM.x, z: CAT_HOLE_POS.z + b * CAT_ROAM.z })));
  for (const to of [CAT_HOLE_POS, ...corners]) { const end = nav.path(START_OUT, to).at(-1); assert.ok(end && Math.hypot(end.x - to.x, end.z - to.z) < 0.3, JSON.stringify(to)); }
  for (const to of PARK_BENCHES) { const end = nav.path(START_OUT, to).at(-1); assert.ok(end && Math.hypot(end.x - to.x, end.z - to.z) < 1.2, JSON.stringify(to)); }
});

test('the pharmacy can be used from outside but its closed door cannot be entered', () => {
  const nav = createNav(0), pharmacy = STATIONS.find((s) => s.id === 'pharmacy')!;
  const end = nav.path(START_OUT, pharmacy.spot).at(-1);
  assert.ok(end && Math.hypot(end.x - pharmacy.spot.x, end.z - pharmacy.spot.z) < 0.35, 'the pharmacy service is reachable');
  assert.equal(nav.isFree(PHARMACY_X - 2.1, HALF_D + 0.1), false, 'the door threshold stays blocked');
  assert.equal(nav.isFree(PHARMACY_X - 2.1, HALF_D - 0.5), false, 'the interior stays inaccessible');
});

test('every game can be walked to, and a second player fits across the table', () => {
  const list = STATIONS.filter((s) => ['pool', 'hockey', 'catch', 'snake', 'pinball'].includes(s.actions[0][0]));
  assert.ok(list.length >= 9 && GAMES_PROPS.every((p) => models.has(p.model)));
  for (let s = 0; s <= MAX_STAGE; s++) {
    const nav = createNav(s);
    for (const t of list) if (t.stage <= s) {
      const two = ['pool', 'hockey'].includes(t.actions[0][0]) ? [t.spot, { x: 2 * t.box[0] - t.spot.x, z: 2 * t.box[2] - t.spot.z }] : [t.spot];
      for (const to of two) { const end = nav.path(START_IN, to).at(-1); assert.ok(end && Math.hypot(end.x - to.x, end.z - to.z) < 0.35, `${t.id} at stage ${s}`); }
    }
  }
});

test('companions from other players are checked', () => {
  assert.equal(sanitizeAppearance({ pet: 'cat-ginger' }).pet, 'cat-ginger');
  for (const pet of ['dragon', 5, null, undefined, '../x']) assert.equal(sanitizeAppearance({ pet }).pet, '');
  assert.ok(isPet('') && petName('dog-corgi') === 'Коргі');
});

/** The street's clock in these runs: the buses keep the timetable by it, so it moves with the simulated time. */
const T0 = Date.UTC(2026, 11, 7, 18, 0, 0);
/** Half an hour of traffic, 30 steps a second. The street is drawn by the same class; only the models are empty here. */
function street(player: THREE.Vector3, seconds: number, each: (cars: { m: THREE.Object3D; dir: number; half: number; v: number; z: number; wild?: boolean }[], t: Traffic) => void): void {
  const t = new Traffic({ asset: () => new THREE.BufferGeometry() } as unknown as Pack, new THREE.Group()), cam = new THREE.Vector3(0, 2, 20);
  for (let i = 0; i < seconds * 30; i++) { t.update(1 / 30, cam, player, undefined, T0 + (i * 1000) / 30); each((t as unknown as { cars: never[] }).cars, t); }
}
test('cars keep to the right and never drive into each other', () => {
  let buses = 0, open = false;
  street(new THREE.Vector3(0, 0, 0), 1800, (cars, t) => {
    for (const a of cars) {
      assert.equal(a.z > ROAD.mid, a.dir > 0);
      for (const b of cars) if (a !== b && a.dir === b.dir && a.m.visible && b.m.visible && !a.wild && !b.wild) assert.ok(Math.abs(a.m.position.x - b.m.position.x) > (a.half + b.half) * 0.95 || Math.abs(a.m.position.x) > 55, `crash at ${a.m.position.x}`);
    }
    if (!!t.gate !== open) { open = !!t.gate; if (open) buses++; }
  });
  assert.ok(buses >= 10, `the bus let people off ${buses} times in half an hour`);
});
test('cars drive round somebody standing on the road, and no careful driver touches them', () => {
  const me = new THREE.Vector3(20, 0, ROAD.laneS), behind = new Set<object>();
  let touched = 0, passed = 0;
  street(me, 300, (cars, t) => {
    if (t.overlaps(me)) touched++;
    for (const c of cars) { const x = c.m.position.x; if (c.dir < 0) continue; if (x < me.x - 3) behind.add(c); else if (x > me.x + 3 && behind.delete(c)) passed++; }
  });
  assert.equal(touched, 0);
  assert.ok(passed >= 8, `cars got past the person ${passed} times in five minutes`);
});

test('both buses can be boarded, leave on time with the passenger, and wait at the opposite stop when the ride ends', () => {
  const t = new Traffic({ asset: () => new THREE.BufferGeometry() } as unknown as Pack, new THREE.Group()), cam = new THREE.Vector3(0, 2, 20), me = new THREE.Vector3(-6, 0, 7.9);
  let now = T0 + 21000; // just after the buses left: the next ones have to come down the street
  const step = () => { now += 1000 / 30; t.update(1 / 30, cam, me, undefined, now); };
  for (const stop of [0, 1]) {
    let n = 0;
    while (!t.boardable(stop) && n++ < 60 * 30) step();
    assert.ok(t.boardable(stop), `bus ${stop} stands at its stop within a minute`);
    assert.equal(busAt(now).at, 'stop', 'and that is when the timetable has it there');
    t.board(stop);
    assert.ok(t.riding && !t.boardable(stop));
    const from = t.carriedAt!.x, depart = busAt(now).depart;
    for (let i = 0; i < 30 && now < depart - 300; i++) step();
    assert.ok(Math.abs(t.carriedAt!.x - from) < 0.5, 'nobody holds the bus, but it does not leave early either');
    while (now < depart + 7500) step();
    assert.ok(Math.abs(t.carriedAt!.x - from) > 30, 'the bus drives off with the passenger on time');
    while (busAt(now).at !== 'stop') step();
    t.arrive(1 - stop);
    while (!boardingOpen(now)) step();
    assert.ok(!t.riding && t.boardable(1 - stop), 'the other bus stands open at the opposite stop');
  }
});

test('the back of the bar is a loop: games room, corridor, lounge and passage can all be walked through', () => {
  const nav = createNav(0), games = { x: -11.5, z: -10.6 }, back = { x: -11.55, z: -13.8 }, far = { x: 9.55, z: -13.8 }, lounge = { x: 9.5, z: -8 }, pass = { x: 5.3, z: -7.8 }, hall = { x: 5.3, z: 3 };
  const reach = (a: { x: number; z: number }, b: { x: number; z: number }) => { const e = nav.path(a, b).at(-1); return !!e && Math.hypot(e.x - b.x, e.z - b.z) < 0.3; };
  for (const [a, b] of [[hall, games], [games, back], [back, far], [far, lounge], [lounge, pass], [pass, hall]]) assert.ok(reach(a, b), `${JSON.stringify(a)} → ${JSON.stringify(b)}`);
  // Going the long way round is a real choice: from the games room to the lounge, the way through the corridor is shorter than back out through the hall.
  const len = (w: { x: number; z: number }[]) => w.reduce((n, p, i) => n + (i ? Math.hypot(p.x - w[i - 1].x, p.z - w[i - 1].z) : 0), 0);
  assert.ok(len(nav.path(games, lounge)) < 40);
  assert.equal(nav.isFree(LOOP.lounge.x0 - 0.05, -10), false, 'through the lounge wall');
  assert.equal(nav.isFree(-6, LOOP.wallZ), false, 'through the games room back wall');
});

test('the road is wide, and the far side stands behind it: nobody is placed in the traffic', () => {
  assert.ok(ROAD.z1 - ROAD.z0 >= 8.4, 'the road is at least 8.4 m wide');
  assert.ok(ROAD.laneS - ROAD.laneN >= 4, 'two lanes with room to pass between them');
  const nav = createNav(0);
  for (const s of [...PARK_BENCHES, ...OUTSEATS]) if (s.z > ROAD.mid) assert.ok(s.z > ROAD.z1 + 0.3, `seat at ${s.x},${s.z} is on the far pavement, not on the road`);
  assert.ok(nav.isFree(8.75, 18 + FAR), 'the park is walkable');
  assert.equal(parkAt(nav, { x: 4, z: ROAD.z1 - 0.5 }).z > ROAD.z1, true, 'a bike left in the road is moved to the pavement');
});
