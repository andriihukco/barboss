import assert from 'node:assert/strict';
import test from 'node:test';
import { Halls, type Member } from '../server/halls';

type Got = { t: string; id?: string; tx?: number };
const member = (id: string, got: Got[]): Member => ({ card: { nick: null, aura: 0, owned: [] }, id, uid: id, look: {}, last: null, hall: 0, send: (t) => got.push(JSON.parse(t)), budget: 12, at: Date.now() });
const at = (x: number, z: number) => JSON.stringify({ t: 's', x, z, tx: x, tz: z, yaw: 0, h: 0, pose: 'idle' });
const ball = (x: number, z: number, tx: number, tz: number) => JSON.stringify({ t: 'sb', x, z, tx, tz, ty: 0.1 });
const balls = (g: Got[]) => g.filter((m) => m.t === 'sb');

test('snowballs reach the hall only in winter, on the street, at a short range and not too often', () => {
  const halls = new Halls(), a: Got[] = [], b: Got[] = [], A = member('a', a), B = member('b', b);
  halls.join(A); halls.join(B); halls.receive(A, at(10, 12));
  const t0 = Date.now() + 1000;
  halls.receive(A, ball(10, 12, 12, 14), t0); assert.equal(balls(b).length, 0, 'theme off');
  halls.winter = true;
  halls.receive(A, ball(10, 12, 12, 14), t0 + 1000); assert.equal(balls(b).length, 1, 'winter, street');
  assert.equal(balls(b)[0].id, 'a', 'the sender id comes from the server');
  halls.receive(A, ball(10, 12, 12, 14), t0 + 1100); assert.equal(balls(b).length, 1, 'too soon after the last');
  halls.receive(A, ball(10, 12, 40, 14), t0 + 3000); assert.equal(balls(b).length, 1, 'too far');
  halls.receive(A, ball(10, 12, 12, 2), t0 + 5000); assert.equal(balls(b).length, 1, 'target inside the bar');
  halls.receive(A, ball(30, 12, 32, 14), t0 + 7000); assert.equal(balls(b).length, 1, 'thrown from where the player is not');
  assert.equal(balls(a).length, 0, 'the thrower already sees their own ball');
});
