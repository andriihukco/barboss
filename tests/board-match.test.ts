import assert from 'node:assert/strict';
import test from 'node:test';
import { Matches } from '../server/matches';
import type { Member } from '../server/halls';

type Got = Record<string, any>;
const person = (id: string) => { const got: Got[] = []; return { m: { id, uid: id, hall: 0, card: { nick: id }, look: {}, send: (t: string) => got.push(JSON.parse(t)) } as unknown as Member, got }; };
const rig = (game: string, opts?: object) => {
  const x = new Matches(async () => 0), a = person('a'), b = person('b');
  [a, b].forEach((p) => x.join(p.m));
  x.receive(a.m, { do: 'seek', game, opts });
  x.receive(b.m, { do: 'seek', game, opts: { clock: '120' } });
  return { x, a, b, last: (p: typeof a) => p.got.filter((g) => g.is === 'start' || g.is === 'move').at(-1)! };
};

test('the one who waited chose the settings, and only a legal move changes the board', () => {
  const { x, a, b, last } = rig('chess', { clock: '30' });
  assert.equal(last(b).opts.clock, '30');
  assert.ok(last(b).left <= 30);
  const white = last(a).turn === 0 ? a : b, black = white === a ? b : a;
  x.receive(black.m, { do: 'move', from: 12, to: 28 });
  x.receive(white.m, { do: 'move', from: 52, to: 20 });
  assert.equal(white.got.filter((g) => g.is === 'move').length, 0);
  x.receive(white.m, { do: 'move', from: 52, to: 36 });
  assert.deepEqual(last(black).board.last, [52, 36]);
  x.close();
});

test('a sea battle never sends the other fleet', () => {
  const { x, a, b, last } = rig('sea');
  assert.equal(last(a).board.ships[0].length, 10);
  assert.equal(last(a).board.ships[1].length, 0);
  assert.equal(last(b).board.ships[0].length, 0);
  x.receive(a.m, { do: 'move', ready: true });
  x.receive(b.m, { do: 'move', ready: true });
  assert.equal(last(a).board.setup, false);
  assert.equal(last(a).board.ships[1].length, 0);
  assert.deepEqual(last(a).board.hits, [[], []]);
  x.close();
});
