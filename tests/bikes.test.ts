import assert from 'node:assert/strict';
import test from 'node:test';
import { Halls, type Member } from '../server/halls';
import { BIKES, BIKE_STOPS, RIDE_Z, ROAD, createNav, parkAt } from '../src/game/layout';
import { THEME } from '../src/game/theme';
import { VEHICLES, kindOf } from '../src/scene/vehicles';

type Got = { t: string; id: number; by: string | null; x: number; z: number; bikes: { by: string | null; x: number }[] };
const member = (id: string, got: Got[]): Member => ({ card: { nick: null, aura: 0, owned: [] }, id, uid: id, look: {}, last: null, hall: 0, send: (t) => got.push(JSON.parse(t)), budget: 12, at: Date.now() });
const at = (x: number, z: number) => JSON.stringify({ t: 's', x, z, tx: x, tz: z, yaw: 0, h: 0, pose: 'idle' });

test('a bicycle is taken by one person, left anywhere, and taken from there by another', () => {
  const halls = new Halls(), a: Got[] = [], b: Got[] = [], c: Got[] = [], A = member('a', a), B = member('b', b), [k] = BIKES, take = JSON.stringify({ t: 'b', on: 0 });
  halls.join(A); halls.join(B);
  halls.receive(A, at(9, 20)); halls.receive(A, take);
  assert.equal(a.at(-1)!.t === 'b', false, 'too far away');
  halls.receive(A, at(k.x, k.z)); halls.receive(B, at(k.x, k.z)); halls.receive(A, take);
  assert.equal(b.at(-1)!.by, 'a'); assert.equal(a.at(-1)!.by, 'a');
  const seen = b.length; halls.receive(B, take); assert.equal(b.length, seen, 'already taken');
  halls.receive(A, at(9, 20)); halls.receive(A, JSON.stringify({ t: 'b', x: 9, z: 20, yaw: 1 }));
  assert.equal(b.at(-1)!.by, null); assert.ok(Math.hypot(b.at(-1)!.x - 9, b.at(-1)!.z - 20) < 0.3);
  halls.receive(B, at(9, 20)); halls.receive(B, take); assert.equal(a.at(-1)!.by, 'b');
  // Whoever leaves the game leaves the bicycle too, and newcomers see it there.
  halls.leave(B); const C = member('c', c); halls.join(C);
  assert.equal(c[0].bikes[0].by, null); assert.ok(Math.abs(c[0].bikes[0].x - 9) < 0.3);
});

test('bicycles stand where people can reach them, never on the road or indoors', () => {
  const nav = createNav(0);
  for (const b of BIKES) assert.ok(nav.isFree(b.x, b.z), JSON.stringify(b));
  for (const p of [{ x: 0, z: 10 }, { x: 0, z: 13 }, { x: 0, z: 0 }, { x: -40, z: 7 }, { x: 5.6, z: 17.2 }, { x: 0, z: 21 }]) {
    const q = parkAt(nav, p);
    assert.ok(nav.isFree(q.x, q.z) && q.z >= RIDE_Z - 0.3 && !(q.z > 8.2 && q.z < 14.8), JSON.stringify([p, q]));
  }
});

test('a stop on each side of the road has one of every vehicle, and the winter ones at Christmas', () => {
  const [near, far] = BIKE_STOPS;
  assert.ok(near.at.every((p) => p.z < ROAD.z0) && far.at.every((p) => p.z > ROAD.z1));
  try {
    for (const [christmas, kinds] of [[false, ['bicycle', 'moto', 'skate', 'scooter']], [true, ['sled', 'snowmobile', 'snowboard', 'kicksled']]] as const) {
      THEME.christmas = christmas;
      assert.deepEqual(BIKES.map((_, id) => kindOf(id)), [...kinds, ...kinds]);
    }
  } finally { THEME.christmas = false; }
  // A rider who stands has both feet on the deck; one who sits has something to hold.
  for (const [kind, v] of Object.entries(VEHICLES)) assert.ok(v.top > 3.9 && (v.seat === null ? v.feet || v.grip : v.grip), kind);
});
