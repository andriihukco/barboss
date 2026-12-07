import assert from 'node:assert/strict';
import test from 'node:test';
import { KEEPER, type Seat } from '../game/layout';
import type { Point } from '../game/logic';
import { BACK_AFTER } from '../game/barman';
import { Barman } from './barman';
import type { Sim } from './Sim';

/** A stand-in for Пилип: walks arrive at once, acts end when told. */
function fake() {
  const s = {
    holder: { visible: true }, pos: { ...KEEPER }, yaw: 0, speed: 1.5, seat: null as Seat | null, held: null as unknown, pose: '', done: null as null | (() => void), walked: [] as Point[],
    stop() { this.done = null; this.seat = null; this.held = null; }, place(p: Point) { this.pos = { x: p.x, z: p.z }; },
    walk(_n: unknown, to: Point, then?: () => void) { this.stop(); this.walked.push(to); this.pos = { x: to.x, z: to.z }; then?.(); },
    act(pose: string, _t: number, done?: () => void) { this.pose = pose; this.done = done ?? null; }, hold(w: unknown) { this.held = w; }, sit(seat: Seat) { this.seat = seat; },
    finish() { const f = this.done; this.done = null; f?.(); },
  };
  return s;
}
const room = { nav: {} as never, freeSeat: () => undefined };

test('a player behind the counter sends Пилип off on foot, the empty counter brings him back', (t) => {
  const real = Math.random; Math.random = () => 0; t.after(() => { Math.random = real; }); // errands are smokes, never the bus
  const s = fake(), b = new Barman(s as unknown as Sim, room);
  b.update(0.1, false); assert.equal(b.duty, 'duty'); assert.equal(b.counter(false), null);
  b.update(0.1, true);
  assert.equal(b.duty, 'away'); assert.equal(s.holder.visible, true); assert.deepEqual(s.walked.length, 1, 'off on an errand');
  assert.equal(b.counter(true), null, 'no bell while the player keeps the counter');
  b.update(0.1, false); assert.equal(b.counter(false), 'empty', 'the player left: the bell shows');
  for (let t = 0; t < BACK_AFTER + 2; t += 0.5) b.update(0.5, false);
  assert.equal(b.duty, 'duty'); assert.deepEqual(s.pos, { x: KEEPER.x, z: KEEPER.z });
  assert.ok(s.walked.some((p) => p.x === KEEPER.x && p.z === KEEPER.z), 'walks back behind the counter, no jump');
});

test('the bell brings him back early, in a hurry', () => {
  const real = Math.random; Math.random = () => 0; // the first errand: a smoke
  const s = fake(), b = new Barman(s as unknown as Sim, room);
  b.update(0.1, true); for (let i = 0; i < 70; i++) b.update(0.1, false);
  Math.random = real;
  assert.equal(b.duty, 'away'); assert.equal(s.pose, 'smoke');
  let speed = 0; const walk = s.walk.bind(s); s.walk = (n, to, then) => { speed = s.speed; walk(n, to, then); };
  b.call();
  assert.equal(b.duty, 'duty'); assert.ok(speed > 2, 'runs when called');
});

test('a player coming to work gets a wave and a free spot; a newcomer gets Пилип by the stool, then he goes back to his day', (t) => {
  const real = Math.random; Math.random = () => 0; t.after(() => { Math.random = real; });
  const s = fake(), b = new Barman(s as unknown as Sim, room);
  b.handOver({ x: 3, z: 0 });
  assert.equal(s.pose, 'wave'); assert.equal(b.duty, 'away');
  s.finish(); assert.equal(s.pose, 'smoke', 'off for a smoke after the wave');
  b.greet({ x: 1, z: 1 }, { x: 1, z: 0 });
  assert.equal(b.hosting, true); assert.deepEqual(s.pos, { x: 1, z: 1 }); assert.equal(s.pose, 'talk');
  for (let i = 0; i < 1000; i++) b.update(0.1, false);
  assert.equal(b.hosting, true, 'stays for the whole welcome'); assert.deepEqual(s.pos, { x: 1, z: 1 });
  b.release(); assert.equal(b.hosting, false); assert.equal(b.duty, 'away');
});
