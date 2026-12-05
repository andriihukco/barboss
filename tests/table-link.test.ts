import assert from 'node:assert/strict';
import test from 'node:test';
import { Matches } from '../server/matches';
import type { Member } from '../server/halls';

const person = (id: string, uid = id) => { const got: Record<string, unknown>[] = []; return { m: { id, uid, hall: 0, card: { nick: id }, look: {}, last: null, budget: 0, at: 0, send: (t: string) => got.push(JSON.parse(t)) } as unknown as Member, got }; };
const rig = () => { const x = new Matches(async () => 0), a = person('a'), b = person('b'), c = person('c', 'a'); [a, b, c].forEach((p) => x.join(p.m)); return { x, a, b, c }; };
const codeOf = (got: Record<string, unknown>[]) => String(got.find((g) => g.is === 'link')?.code);

test('a table link starts the game when a friend opens it, and works once', () => {
  const { x, a, b } = rig();
  x.receive(a.m, { do: 'link', game: 'ttt' });
  const code = codeOf(a.got);
  assert.match(code, /^[a-z0-9]{6,12}$/);
  x.receive(b.m, { do: 'join', code });
  assert.ok(a.got.some((g) => g.is === 'start' && g.game === 'ttt') && b.got.some((g) => g.is === 'start'));
  x.close();
  const d = person('d'); x.join(d.m); x.receive(d.m, { do: 'join', code });
  assert.ok(d.got.some((g) => g.is === 'no'), 'a used link is dead');
});
test('a table link is refused after ten minutes, after the host leaves, and for the host themselves', () => {
  const { x, a, b, c } = rig();
  x.receive(a.m, { do: 'link', game: 'four' }, 1000);
  const code = codeOf(a.got);
  x.receive(c.m, { do: 'join', code }, 2000);
  assert.ok(c.got.some((g) => g.is === 'no'), 'same account');
  x.receive(b.m, { do: 'join', code }, 1000 + 11 * 60_000);
  assert.ok(b.got.some((g) => g.is === 'no'), 'expired');
  x.receive(a.m, { do: 'link', game: 'four' }, 1000 + 12 * 60_000);
  const second = codeOf(a.got.slice(a.got.length - 2));
  x.leave(a.m);
  x.receive(b.m, { do: 'join', code: second }, 1000 + 12 * 60_000 + 1000);
  assert.equal(b.got.filter((g) => g.is === 'no').length, 2, 'host gone');
});
