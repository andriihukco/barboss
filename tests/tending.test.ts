import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Halls, ORDER_MIN_AGE, type Member } from '../server/halls';
import { BAR_WAIT } from '../src/game/barorders';
import { COCKTAILS } from '../src/game/content';
import { KEEPER } from '../src/game/layout';

type Any = any; // eslint-disable-line
const drink = COCKTAILS[0], right = { base: drink.base, mixer: drink.mixer, garnish: drink.garnish };
const tick = () => new Promise((r) => setImmediate(r));

function bar(error: string | null = null) {
  const halls = new Halls(), money: string[] = [];
  halls.sell = async (uid, d) => { money.push(`${uid} buys ${d}`); return error; };
  halls.tendPay = async (uid, kind) => { money.push(`${uid} ${kind}`); return 90; };
  let now = Date.now();
  const person = (id: string) => {
    const got: Any[] = [], m: Member = { card: { nick: id, aura: 0, owned: [] }, id, uid: id, look: {}, last: null, hall: 0, send: (s) => got.push(JSON.parse(s)), budget: 12, at: now };
    halls.join(m, undefined, true);
    return { m, say: (p: object) => { m.budget = 12; halls.receive(m, JSON.stringify(p), now); }, last: (t: string) => got.filter((g) => g.t === t).at(-1) };
  };
  const behind = (p: ReturnType<typeof person>) => { p.say({ t: 's', x: KEEPER.x, z: KEEPER.z, floor: 'ground' }); p.say({ t: 'bw', on: true }); };
  return { halls, money, person, behind, later: (ms: number) => { now += ms; halls.tick(now); } };
}

test('with nobody behind the counter the guest buys the usual way', () => {
  const b = bar(), guest = b.person('guest');
  guest.say({ t: 'bo', drink: drink.id });
  assert.equal(guest.last('bo').state, 'self');
});

test('standing elsewhere and saying "I work here" takes no orders', () => {
  const b = bar(), liar = b.person('liar'), guest = b.person('guest');
  liar.say({ t: 's', x: 0, z: 3, floor: 'ground' }); liar.say({ t: 'bw', on: true });
  guest.say({ t: 'bo', drink: drink.id });
  assert.equal(guest.last('bo').state, 'self');
});

test('orders line up for the first player behind the counter; a wrong mix is mixed again, a right one is sold once', async () => {
  const b = bar(), keeper = b.person('keeper'), one = b.person('one'), two = b.person('two');
  b.behind(keeper);
  one.say({ t: 'bo', drink: drink.id }); two.say({ t: 'bo', drink: drink.id });
  assert.deepEqual(keeper.last('bq').orders.map((o: Any) => o.name), ['one', 'two']);
  assert.deepEqual([two.last('bo').state, two.last('bo').place, two.last('bo').by], ['wait', 2, 'keeper']);
  const id = keeper.last('bq').orders[0].id as string;
  b.later(ORDER_MIN_AGE + 1);
  keeper.say({ t: 'bs', id, base: 'x', mixer: 'x', garnish: right.garnish });
  assert.equal(keeper.last('bs').state, 'redo');
  keeper.say({ t: 'bs', id, ...right }); keeper.say({ t: 'bs', id, ...right });
  await tick(); await tick();
  assert.deepEqual(b.money, [`one buys ${drink.id}`, 'keeper tend_perfect']);
  assert.equal(one.last('bo').state, 'served');
  assert.equal(two.last('bo').place, 1);
});

test('any drink on the menu goes through the line; one right bottle serves it', async () => {
  const b = bar(), keeper = b.person('keeper'), guest = b.person('guest');
  b.behind(keeper);
  guest.say({ t: 'bo', drink: 'beer-dark' });
  b.later(ORDER_MIN_AGE + 1);
  keeper.say({ t: 'bs', id: keeper.last('bq').orders[0].id, base: 'Темне пиво', mixer: '', garnish: '' });
  await tick(); await tick();
  assert.deepEqual(b.money, ['guest buys beer-dark', 'keeper tend_ok']);
});

test('only the keeper serves, and a guest who cannot pay earns the keeper nothing', async () => {
  const b = bar('no_money'), keeper = b.person('keeper'), second = b.person('second'), guest = b.person('guest');
  b.behind(keeper); b.behind(second);
  guest.say({ t: 'bo', drink: drink.id });
  const id = keeper.last('bq').orders[0].id as string;
  assert.deepEqual(second.last('bq').orders, []);
  b.later(ORDER_MIN_AGE + 1);
  second.say({ t: 'bs', id, ...right });
  assert.equal(second.last('bs').state, 'gone');
  keeper.say({ t: 'bs', id, ...right });
  await tick(); await tick();
  assert.deepEqual([guest.last('bo').state, guest.last('bo').error, keeper.last('bs').state], ['no', 'no_money', 'no']);
  assert.deepEqual(b.money, [`guest buys ${drink.id}`]);
});

test('a keeper who leaves hands the line to the next one; with none left, or after too long, the guest buys the usual way', () => {
  const b = bar(), keeper = b.person('keeper'), second = b.person('second'), guest = b.person('guest');
  b.behind(keeper); b.behind(second);
  guest.say({ t: 'bo', drink: drink.id });
  b.halls.leave(keeper.m, true);
  assert.equal(second.last('bq').orders.length, 1);
  assert.equal(guest.last('bo').by, 'second');
  b.later(BAR_WAIT + 1);
  assert.equal(guest.last('bo').state, 'self');
  guest.say({ t: 'bo', drink: drink.id });
  second.say({ t: 's', x: 0, z: 3, floor: 'ground' });
  b.later(1000);
  assert.equal(guest.last('bo').state, 'self');
});
