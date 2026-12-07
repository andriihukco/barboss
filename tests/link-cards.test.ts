import assert from 'node:assert/strict';
import test from 'node:test';
import type { Member } from '../server/halls';
import { Matches } from '../server/matches';
import { Parties } from '../server/party';
import { inviteCard, tableCard, withCard } from '../server/seo';

const person = (id: string, nick = id) => { const got: Record<string, unknown>[] = []; return { m: { id, uid: id, hall: 0, card: { nick }, look: {}, last: null, budget: 0, at: 0, send: (t: string) => got.push(JSON.parse(t)) } as unknown as Member, got }; };

test('a friend link card names the pet when there is one', () => {
  const pet = inviteCard('abcd1234', { name: 'Тарас', aura: 4, joined: 2, pet: 'dog-corgi', petName: 'Бублик', card: '17' });
  assert.equal(pet.title, 'Тарас запрошує тебе у BarBoss');
  assert.match(pet.description, /^Аура 4, друзів у барі 2, улюбленець Бублик \(коргі\)\./);
  assert.equal(pet.image?.url, 'https://www.barboss.bar/i/abcd1234.png?v=17');
  assert.doesNotMatch(inviteCard('abcd1234', { name: 'Тарас', aura: 4, joined: 2, pet: '' }).description, /улюбленець/);
  assert.match(inviteCard('abcd1234', { name: 'Тарас', aura: 0, joined: 0, pet: 'cat-grey' }).description, /улюбленець сірий кіт/);
  assert.equal(inviteCard('abcd1234').title, 'Тебе запросили у BarBoss');
});

test('a game link card says the game and who calls, while the link works', () => {
  const x = new Matches(async () => 0), a = person('a', 'Оля'), b = person('b');
  [a, b].forEach((p) => x.join(p.m));
  x.receive(a.m, { do: 'link', game: 'four' });
  const code = String(a.got.find((g) => g.is === 'link')?.code);
  const l = x.link(code);
  assert.deepEqual(l && { game: l.game, host: l.host, uid: l.uid }, { game: 'four', host: 'Оля', uid: 'a' });
  const c = tableCard(code, { kind: 'match', game: 'four', host: 'Оля', until: l!.until, n: 1 }, true);
  assert.equal(c.title, 'Оля кличе зіграти: Чотири в ряд');
  assert.equal(c.image?.url, `https://www.barboss.bar/t/${code}.png?v=${l!.until}`);
  const html = withCard('<title>x</title><meta property="og:title" content="old" /><meta property="og:image" content="old" />', c);
  assert.match(html, /<meta property="og:title" content="Оля кличе зіграти: Чотири в ряд"/);
  x.receive(b.m, { do: 'join', code });
  assert.equal(x.link(code), null, 'a used link is gone');
  assert.equal(tableCard(code, null, false).title, 'Стіл у BarBoss уже закрито');
  x.close();
});

test('a table link card counts the seats and stops when the table is full or playing', () => {
  let now = 1000;
  const x = new Parties(async () => 0, () => false, Math.random, () => now), a = person('a', 'Тарас');
  x.join(a.m);
  x.receive(a.m, { do: 'open', game: 'durak' });
  const t = [...a.got].reverse().find((g) => g.is === 'table')?.table as { code: string };
  const l = x.link(t.code);
  assert.deepEqual(l && { game: l.game, host: l.host, n: l.n }, { game: 'durak', host: 'Тарас', n: 1 });
  assert.match(tableCard(t.code, { kind: 'party', game: 'durak', host: 'Тарас', until: l!.until, n: 1 }, false).description, /За столом 1 з 6, грають від 2\./);
  now += 31 * 60_000;
  assert.equal(x.link(t.code), null, 'an old link is gone');
  x.close();
});
