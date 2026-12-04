import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Halls, type Member } from '../server/halls';

const member = (id: string, got: unknown[]): Member => ({ card: { nick: null, aura: 0, owned: [] }, id, uid: id, look: {}, last: null, hall: 0, send: (t) => got.push(JSON.parse(t)), budget: 12, at: Date.now() });
const sent = (got: unknown[], t: string): any[] => (got as { t: string }[]).filter((m) => m.t === t); // eslint-disable-line @typescript-eslint/no-explicit-any

test('the singer\'s song reaches the others in the hall, and only from Apple', () => {
  const halls = new Halls(), a: unknown[] = [], b: unknown[] = [], A = member('a', a), B = member('b', b);
  halls.join(A); halls.join(B);
  halls.receive(A, JSON.stringify({ t: 'q', do: 'join' })); // only the one whose turn it is may sing to the hall
  const ok = 'https://audio-ssl.itunes.apple.com/x.m4a';
  halls.receive(A, JSON.stringify({ t: 'k', on: true, title: 'Song', artist: 'Band', url: ok, off: 40, sec: 200 }));
  halls.receive(A, JSON.stringify({ t: 'k', on: true, title: 'Evil', artist: 'x', url: 'https://evil.example/x.m4a', off: 0, sec: 1 }));
  const k = sent(b, 'k');
  assert.equal(k.length, 1);
  assert.deepEqual([k[0].on, k[0].url, k[0].id, k[0].off], [true, ok, 'a', 40]);
  assert.equal(sent(a, 'k').length, 0, 'the singer is not told about their own song');
  halls.receive(A, JSON.stringify({ t: 'k', on: false }));
  assert.equal(sent(b, 'k').at(-1).on, false);
  halls.leave(A);
  assert.equal(sent(b, 'k').length, 3, 'leaving also ends the song');
});

test('somebody who comes in late joins the song where it has got to', () => {
  const halls = new Halls(), a: unknown[] = [], c: unknown[] = [], A = member('a', a), C = member('c', c);
  halls.join(A);
  halls.receive(A, JSON.stringify({ t: 'q', do: 'join' }));
  halls.receive(A, JSON.stringify({ t: 'k', on: true, title: 'Song', artist: 'Band', url: 'https://audio-ssl.itunes.apple.com/x.m4a', off: 40, sec: 200 }), Date.now());
  A.song!.since -= 12000;
  halls.join(C);
  const k = sent(c, 'k');
  assert.equal(k.length, 1);
  assert.ok(k[0].on && k[0].ago > 11.5 && k[0].ago < 13, `ago ${k[0].ago}`);
  assert.equal(k[0].title, 'Song');
});
