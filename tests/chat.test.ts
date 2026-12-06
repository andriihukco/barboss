import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanChat, mentions, typing, CHAT_MAX } from '../src/game/chat';
import { COMING_GAP, Halls, type Member } from '../server/halls';

const member = (id: string, nick: string, got: string[] = []): Member => ({ card: { nick, aura: 0, owned: [] }, id, uid: id, look: {}, last: null, hall: 0, send: (t) => void got.push(t), budget: 12, at: Date.now() });
const types = (got: string[], t: string) => got.map((g) => JSON.parse(g) as Record<string, unknown>).filter((m) => m.t === t);

test('a chat line is cleaned and limited', () => {
  assert.equal(cleanChat('  привіт \n\n  світ  '), 'привіт світ');
  assert.equal(cleanChat(5), ''); assert.equal(cleanChat('x'.repeat(999)).length, CHAT_MAX);
});

test('@nick finds the player, but not a longer name', () => {
  assert.ok(mentions('гей @Мирон, іди сюди', 'Мирон')); assert.ok(mentions('@мирон', 'Мирон'));
  assert.ok(!mentions('@Мироненко тут', 'Мирон')); assert.ok(!mentions('пошта a@Мирон', 'Мирон')); assert.ok(!mentions('привіт', null));
  assert.equal(typing('привіт @Ми'), 'Ми'); assert.equal(typing('привіт'), null);
});

test('everybody in every hall hears a chat line, with the name from the server', () => {
  const halls = new Halls(), a: string[] = [], b: string[] = [], pa = member('a', 'Оксана', a), pb = member('b', 'Тарас', b);
  halls.join(pa); halls.join(pb);
  halls.receive(pa, JSON.stringify({ t: 'c', text: ' привіт  ', from: 'Підробка' }));
  for (const got of [a, b]) { const c = types(got, 'c').find((m) => m.kind === 'say'); assert.equal(c?.from, 'Оксана'); assert.equal(c?.text, 'привіт'); }
});

test('the bar announces who comes in and goes out, and a newcomer reads the recent lines', () => {
  const halls = new Halls(), a: string[] = [], pa = member('a', 'Оксана', a);
  halls.join(pa);
  assert.ok(types(a, 'c').some((m) => m.kind === 'sys' && String(m.text).includes('Оксана')));
  halls.receive(pa, JSON.stringify({ t: 'c', text: 'доброго вечора' }));
  const late: string[] = [], pl = member('l', 'Тарас', late); halls.join(pl);
  const history = types(late, 'ch')[0]?.lines as { text: string }[];
  assert.ok(history.some((l) => l.text === 'доброго вечора'));
  halls.leave(pl);
  assert.ok(types(a, 'c').some((m) => m.kind === 'sys' && String(m.text).includes('Тарас') && String(m.text).includes('вийшов')));
});

test('what is said aloud reaches the hall but not the chat history', () => {
  const halls = new Halls(), a: string[] = [], b: string[] = [], pa = member('a', 'Оксана', a), pb = member('b', 'Тарас', b);
  halls.join(pa); halls.join(pb);
  halls.receive(pa, JSON.stringify({ t: 'say', text: 'слава Україні' }));
  assert.equal(types(b, 'say')[0]?.final, true); assert.equal(types(b, 'say')[0]?.text, 'слава Україні'); assert.equal(types(b, 'say')[0]?.id, 'a'); assert.equal(types(a, 'say').length, 0);
  const late: string[] = []; halls.join(member('l', 'Х', late));
  assert.ok(!((types(late, 'ch')[0]?.lines ?? []) as { text: string }[]).some((l) => l.text === 'слава Україні'));
});

test('words still being recognised are passed on as not final, and the bar knows who is online', () => {
  const halls = new Halls(), a: string[] = [], b: string[] = [], pa = member('a', 'Оксана', a), pb = member('b', 'Тарас', b);
  halls.join(pa); halls.join(pb);
  halls.receive(pa, JSON.stringify({ t: 'say', text: 'слава', final: false }));
  assert.equal(types(b, 'say')[0]?.final, false);
  assert.deepEqual(halls.online().map((o) => o.nick).sort(), ['Оксана', 'Тарас']);
});

test('a crowd arriving together is announced in one line, not one line each', () => {
  const halls = new Halls(), a: string[] = [], t0 = Date.now();
  halls.join(member('a', 'Оксана', a));
  for (let i = 0; i < 6; i++) halls.join(member(`g${i}`, `Гість${i}`, []));
  const sys = () => types(a, 'c').filter((m) => m.kind === 'sys').map((m) => String(m.text));
  assert.equal(sys().length, 1, 'only the first arrival is told at once');
  halls.tick(t0 + COMING_GAP + 500);
  const line = sys()[1];
  assert.ok(line?.startsWith('Зайшли у бар: Гість0, Гість1, Гість2'), line);
  assert.ok(line.endsWith('і ще 3'), line);
  halls.tick(t0 + COMING_GAP * 3);
  assert.equal(sys().length, 2, 'nothing more to tell');
});
