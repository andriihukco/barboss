import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Halls, type Member } from '../server/halls';
import { openDb } from '../server/db';
import { BROWSER_PAID, prepare } from '../server/social';
import { KEEPER } from '../src/game/layout';
import { LIFT, PUMP, partSpot } from '../src/game/pump';

type Any = any; // eslint-disable-line
const settle = () => new Promise((r) => setImmediate(r));

function bar() {
  const halls = new Halls(), paid: string[] = [], acts: string[] = [];
  halls.pumpOn = true;
  halls.pumpPay = async (uid) => { paid.push(uid); return 120; };
  halls.onAct = (uid, kind) => { acts.push(`${uid} ${kind}`); };
  let now = Date.now();
  const person = (id: string) => {
    const got: Any[] = [], m: Member = { card: { nick: id, aura: 0, owned: [] }, id, uid: id, look: {}, last: null, hall: 0, send: (s) => got.push(JSON.parse(s)), budget: 12, at: now };
    halls.join(m, undefined, true);
    const say = (p: object) => { m.budget = 12; halls.receive(m, JSON.stringify(p), now); };
    return { m, say, last: (t: string) => got.filter((g) => g.t === t).at(-1), go: (to: { x: number; z: number }, floor = 'basement') => say({ t: 's', x: to.x, z: to.z, tx: to.x, tz: to.z, floor }) };
  };
  return { halls, paid, acts, person, later: (ms: number) => { now += ms; halls.tick(now); } };
}

test('a broken pump is told to the hall, and to whoever comes in later', () => {
  const b = bar(), early = b.person('early');
  assert.equal(early.last('pp'), undefined);
  assert.equal(b.halls.dry('early'), false);
  b.later(PUMP.first + 5000);
  assert.equal(early.last('pp').broken, true);
  assert.equal(b.halls.dry('early'), true);
  assert.equal(b.person('late').last('pp').parts.length, PUMP.parts);
});

test('no beer from the player behind the counter, other drinks as before', () => {
  const b = bar(), keeper = b.person('keeper'), guest = b.person('guest');
  keeper.go(KEEPER, 'ground'); keeper.say({ t: 'bw', on: true });
  guest.say({ t: 'bo', drink: 'beer-light' });
  assert.equal(guest.last('bo').state, 'wait');
  b.later(PUMP.first + 5000);
  assert.deepEqual([guest.last('bo').state, guest.last('bo').error], ['no', 'no_beer']);
  guest.say({ t: 'bo', drink: 'cider' });
  assert.equal(guest.last('bo').error, 'no_beer');
  guest.say({ t: 'bo', drink: 'try-vyshni' });
  assert.equal(guest.last('bo').state, 'wait');
});

test('three parts by the lift: the pump works, those who carried are paid once', async () => {
  const b = bar(), a = b.person('a'), watcher = b.person('watcher');
  b.later(PUMP.first + 5000);
  a.go({ x: 0, z: 0 }, 'ground'); a.say({ t: 'pm', do: 'take' });
  const parts = a.last('pp').parts;
  a.say({ t: 'pm', do: 'pick', part: 0 });
  assert.equal(a.last('pp').parts[0].state, 'free', 'cannot pick up from the floor above');
  for (let i = 0; i < PUMP.parts; i++) { a.go(partSpot(parts[i])); a.say({ t: 'pm', do: 'pick', part: i }); }
  assert.equal(watcher.last('pp').parts[0].state, 'held');
  a.go(LIFT); a.say({ t: 'pm', do: 'load' }); a.say({ t: 'pm', do: 'load' });
  await settle();
  assert.deepEqual([watcher.last('pp').broken, watcher.last('pp').end, watcher.last('pp').names], [false, 'fixed', ['a']]);
  assert.deepEqual(b.paid, ['a']);
  assert.ok(b.acts.includes('a pump_fixed'));
  assert.equal(a.last('pw').pay, 120);
  assert.equal(b.halls.dry('a'), false);
});

test('whoever leaves puts their part back', () => {
  const b = bar(), a = b.person('a'), c = b.person('c');
  b.later(PUMP.first + 5000);
  for (const p of [a, c]) { p.go({ x: 0, z: 0 }); p.say({ t: 'pm', do: 'take' }); }
  a.go(partSpot(a.last('pp').parts[0])); a.say({ t: 'pm', do: 'pick', part: 0 });
  b.halls.leave(a.m, true);
  assert.equal(c.last('pp').parts[0].state, 'free');
});

test('the shop refuses beer while the pump is broken, and the browser cannot claim the reward', async () => {
  const halls = { dry: () => true } as unknown as Halls, db = null as never, me = { uid: 'u' } as never;
  await assert.rejects(prepare(db, halls, me, 'buy_item', { item: 'beer-dark' }), /no_beer/);
  await prepare(db, halls, me, 'buy_item', { item: 'try-vyshni' });
  assert.ok(!BROWSER_PAID.has('pump_fix'));
});

test('the database pays the repair once in a while, 120', async () => {
  const db = await openDb('');
  const reward = (await db.query(`select amount, daily from public.rewards where kind = 'pump_fix'`)).rows[0];
  assert.deepEqual([Number(reward.amount), Number(reward.daily)], [120, 3]);
  await db.close();
});

test('with the switch off the pump never breaks and beer is sold', async () => {
  const halls = new Halls();
  assert.equal(halls.pumpOn, false);
  assert.equal(halls.dry('nobody'), false);
});
