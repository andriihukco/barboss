import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Halls, ROOM_BASE, type Member } from '../server/halls';
import { MIRROR_SEED } from '../src/game/raid/arena';
import { EMPTY_STATS } from '../src/game/ranks';

type Any = any; // eslint-disable-line

function bar() {
  const halls = new Halls();
  halls.raidOn = true; halls.raidMode = 'round';
  const saved: [string, string | null][] = [], paid: string[] = [];
  const roles = new Map<string, string | null>();
  halls.roleSave = async (uid, role) => { saved.push([uid, role]); roles.set(uid, role); };
  halls.roleOf = async (uid) => roles.get(uid) ?? null;
  halls.statsOf = async () => ({ ...EMPTY_STATS, acts: { song_sung: 30 } });
  halls.roundPay = async (uid) => { paid.push(uid); return 60; };
  let now = 1_000_000;
  const person = (id: string) => {
    const got: Any[] = [], m: Member = { card: { nick: id, aura: 0, owned: [] }, id, uid: id, look: {}, last: null, hall: 0, send: (s) => got.push(JSON.parse(s)), budget: 12, at: now };
    halls.join(m, undefined, true);
    const say = (p: object) => { m.budget = 30; halls.receive(m, JSON.stringify(p), now); };
    return { m, got, say, last: (t: string) => got.filter((g) => g.t === t).at(-1) };
  };
  const flush = () => new Promise((r) => setTimeout(r, 5));
  return { halls, saved, paid, person, flush, step: (ms: number) => { now += ms; halls.raidTick(now); } };
}

test('a role is chosen in the bar, saved, and taken into the round match when its owner has earned it', async () => {
  const b = bar(), p = b.person('a');
  p.say({ t: 'rq', do: 'role', role: 'singer' });
  p.say({ t: 'rq', do: 'role', role: 'wizard' });
  await b.flush();
  assert.deepEqual(b.saved, [['a', 'singer'], ['a', null]], 'an unknown role clears the choice instead of being saved');
  p.say({ t: 'rq', do: 'role', role: 'singer' });
  await b.flush();
  p.say({ t: 'rq', do: 'solo' });
  await b.flush();
  assert.equal(p.m.hall >= 200000, true);
  const hall = p.last('hall');
  assert.equal(hall.raid.mode, 'round');
  assert.equal(hall.raid.seed, MIRROR_SEED);
  assert.equal(p.last('ro').role, 'singer');
  assert.ok(p.last('rp'), 'the first phase is announced');
  assert.ok(p.got.some((g) => g.t === 'in' && g.a), 'the bots are shown to the player');
});

test('a person alone plays against bots to the end, is paid for a win and goes back to the bar', async () => {
  const b = bar(), p = b.person('a');
  p.say({ t: 'rq', do: 'solo' });
  await b.flush();
  for (let k = 0; k < 60_000 && !p.last('rend'); k++) b.step(50);
  const end = p.last('rend');
  assert.ok(end, 'the match ends by itself');
  assert.ok(end.why === 'match_win' || end.why === 'match_loss');
  assert.equal(end.score.length, 2);
  await b.flush();
  assert.equal(p.m.raid, undefined);
  assert.ok(p.m.hall > 0 && p.m.hall < ROOM_BASE, 'back in a bar hall');
  assert.equal(b.halls.raids.count, 0, 'the run is closed');
  if (end.why === 'match_win') assert.deepEqual(b.paid, ['a']); else assert.deepEqual(b.paid, []);
});

test('a body that moves is shown to its team at once, and to the other team only once it is in sight', async () => {
  const b = bar(), a1 = b.person('a1'), a2 = b.person('a2'), c1 = b.person('c1');
  const lobby = b.halls.lobby;
  lobby.ask(a1.m, { do: 'invite', to: 'a2' }, 1); lobby.ask(a2.m, { do: 'yes' }, 1); lobby.ask(a2.m, { do: 'ready' }, 1);
  lobby.ask(a1.m, { do: 'queue' }, 1); lobby.ask(c1.m, { do: 'queue' }, 1);
  lobby.tick(1 + 30_000);
  await b.flush();
  assert.ok(a1.m.hall >= 200000 && c1.m.hall === a1.m.hall, 'both teams are in one match');
  for (let k = 0; k < 400 && a1.last('rp')?.phase !== 'action'; k++) b.step(50);
  assert.equal(a1.last('rp')?.phase, 'action');
  a2.got.length = 0; c1.got.length = 0;
  const at = a1.m.last as Any;
  a1.say({ t: 's', x: at.x, z: at.z, tx: 0, tz: 0, yaw: 0, floor: 'maze', pose: 'walk' });
  assert.ok(a2.got.some((g) => g.t === 's' && g.id === 'a1'), 'a teammate is told');
  assert.ok(!c1.got.some((g) => g.t === 's' && g.id === 'a1'), 'the other team, far off and behind walls, is not');
});
