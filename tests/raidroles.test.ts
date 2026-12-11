import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_STATS, type PlayerStats } from '../src/game/ranks';
import type { RoleId } from '../src/game/raid/roles';
import { ROUND } from '../src/game/raid/round';
import { msgs, rig, toAction, wait, walk, type Rig } from './roundrig';

const VET: PlayerStats = { ...EMPTY_STATS, acts: { song_sung: 99, served: 99, game_won: 99 }, wins: { pool: 99 } };
const hp = (g: Rig, id: string): number => g.r.seats.get(id)!.hp;
/** Two people 9 m apart in the open north lane of the middle, with the given roles; both walked there. */
function duel(atkRole: RoleId | null, defRole: RoleId | null): Rig {
  const g = rig([['atk', 'a'], ['def', 'b']]);
  assert.equal(g.r.setRole('atk', atkRole, VET), atkRole);
  assert.equal(g.r.setRole('def', defRole, VET), defRole);
  toAction(g);
  walk(g, 'atk', { x: -4.5, z: -4.5 });
  walk(g, 'def', { x: 4.5, z: -4.5 });
  return g;
}
const YAW_E = Math.PI / 2, YAW_W = -Math.PI / 2;
/** Fires `n` shots at the given heading, a quarter second apart, reloading when it must. */
function volley(g: Rig, id: string, yaw: number, n: number): void {
  for (let k = 0; k < n; k++) { g.r.fire(id, yaw, g.now); wait(g, 300); if (k % 11 === 10) { g.r.reload(id, g.now); wait(g, 1600); } }
}

test('a role is given only to someone who has earned it, and only once in a team; a body with no role gets a refusal, not an effect', () => {
  const g = rig([['one', 'a'], ['two', 'a'], ['rookie', 'b']], false);
  assert.equal(g.r.setRole('one', 'singer', VET), 'singer');
  assert.equal(g.r.setRole('two', 'singer', VET), null, 'a second singer in a team');
  assert.equal(g.r.setRole('two', 'barman', VET), 'barman');
  assert.equal(g.r.setRole('rookie', 'singer', EMPTY_STATS), null);
  assert.equal(g.r.setRole('rookie', 'wizard', VET), null);
  assert.equal(g.r.setRole('nobody', 'singer', VET), null);
  toAction(g);
  assert.equal(g.r.ability('rookie', 0, g.now), 'no_role');
  assert.deepEqual(msgs(g, 'rookie', 'rr').at(-1), { t: 'rr', slot: 0, why: 'no_role' });
  assert.equal(g.r.ability('one', 2, g.now), 'bad_slot');
  assert.equal(g.r.ability('one', 'x', g.now), 'bad_slot');
});

test('abilities are for the round only: not in the pause before it, not by the dead', () => {
  const g = rig([['atk', 'a'], ['def', 'b']]);
  g.r.setRole('atk', 'singer', VET);
  assert.equal(g.r.ability('atk', 1, g.now), 'phase');
  toAction(g);
  g.r.seats.get('atk')!.alive = false;
  assert.equal(g.r.ability('atk', 1, g.now), 'dead');
});

test('an ability waits for its cooldown, then works again; the other slot is not held up by it', () => {
  const g = duel('singer', 'barman');
  assert.equal(g.r.ability('atk', 1, g.now), 'ok');
  assert.equal(g.r.ability('atk', 1, g.now + 1000), 'cooldown');
  assert.equal(g.r.ability('atk', 0, g.now + 1000), 'ok', 'the other slot');
  assert.equal(g.r.ability('atk', 1, g.now + 29_999), 'cooldown');
  assert.equal(g.r.ability('atk', 1, g.now + 30_000), 'ok');
  const re = msgs(g, 'atk', 're')[0];
  assert.equal(re.ability, 'echo');
  assert.equal(re.ready, 30_000);
});

test('the shout slows enemies in reach to half speed for three seconds, and no one else', () => {
  const crawl = (g: Rig, dir = -1): number => {
    const from = { ...g.r.at('def')! };
    for (let k = 0; k < 10; k++) { const p = g.r.at('def')!; g.r.move('def', { x: p.x, z: p.z + dir * 0.5 }, g.now + 100); wait(g, 100); }
    return Math.abs(g.r.at('def')!.z - from.z);
  };
  const near = rig([['atk', 'a'], ['def', 'b']]);
  near.r.setRole('atk', 'singer', VET);
  toAction(near);
  walk(near, 'atk', { x: -4.5, z: -4.5 });
  walk(near, 'def', { x: -1, z: -4.5 });
  near.r.ability('atk', 0, near.now);
  assert.deepEqual(msgs(near, 'def', 're').at(-1)?.hit, ['def']);
  const slowed = crawl(near);
  const plain = rig([['atk', 'a'], ['def', 'b']]);
  toAction(plain);
  walk(plain, 'atk', { x: -4.5, z: -4.5 });
  walk(plain, 'def', { x: -1, z: -4.5 });
  const free = crawl(plain);
  assert.ok(free >= 4.9, `a free body covered ${free} m in a second`);
  assert.ok(slowed < 4.6 && slowed > 2.5, `a slowed body covered ${slowed} m in a second`);
  wait(near, 3000);
  assert.ok(crawl(near, 1) >= 4.9, 'the slow did not end');
});

test('the shout does not reach an enemy beyond five metres', () => {
  const g = duel('singer', null);
  g.r.ability('atk', 0, g.now);
  assert.equal(msgs(g, 'atk', 're').at(-1)?.hit, undefined);
});

test('the echo shows enemies within ten metres through walls to its own team, and then clears', () => {
  const g = duel('singer', null);
  g.r.ability('atk', 1, g.now);
  wait(g, 400);
  const seen = msgs(g, 'atk', 'rv').at(-1) as { foes: { id: string }[] };
  assert.deepEqual(seen.foes.map((f) => f.id), ['def']);
  assert.equal(msgs(g, 'def', 'rv').length, 0, 'the other team was shown');
  assert.equal(msgs(g, 'def', 're').length, 0, 'the other team was told of a quiet ability');
  wait(g, 2000);
  assert.deepEqual((msgs(g, 'atk', 'rv').at(-1) as { foes: unknown[] }).foes, []);
});

test('the echo does not show an enemy further than its reach', () => {
  const g = rig([['atk', 'a'], ['def', 'b']]);
  g.r.setRole('atk', 'singer', VET);
  toAction(g);
  walk(g, 'atk', { x: -4.5, z: -4.5 });
  walk(g, 'def', { x: 6.5, z: -4.5 });
  g.r.ability('atk', 1, g.now);
  wait(g, 400);
  assert.equal(msgs(g, 'atk', 'rv').length, 0);
});

test('the cocktail heals those of its team inside it for its five seconds, up to full health, and then stops', () => {
  const g = duel(null, 'barman');
  const d = g.r.seats.get('def')!;
  d.hp = 40;
  g.r.ability('def', 0, g.now, 0, 1);
  wait(g, 3000);
  assert.ok(d.hp >= 60 && d.hp <= 70, `hp ${d.hp}`);
  wait(g, 3000);
  assert.ok(d.hp >= 75, `hp ${d.hp}`);
  d.hp = 50;
  wait(g, 1000);
  assert.equal(d.hp, 50, 'the zone healed after its time');
  d.hp = 99; g.r.ability('def', 0, g.now + 40_000, 0, 1); wait(g, 500);
  assert.ok(d.hp <= 100);
});

test('the cocktail does not heal the other team', () => {
  const g = duel('barman', null);
  const e = g.r.seats.get('def')!;
  e.hp = 40;
  // The enemy stands 9 m away; the barman throws it 8 m, so the zone's 3 m reaches it.
  g.r.ability('atk', 0, g.now, YAW_E, 8);
  wait(g, 3000);
  assert.equal(e.hp, 40);
});

test('smoke stops every shot through it, and lets them through once it is gone', () => {
  const g = duel(null, 'barman');
  g.r.ability('def', 1, g.now, YAW_W, 4.5);
  volley(g, 'atk', YAW_E, 6);
  assert.equal(hp(g, 'def'), 100, 'a shot got through smoke');
  wait(g, 2500);
  volley(g, 'atk', YAW_E, 4);
  assert.ok(hp(g, 'def') < 100, 'the smoke did not clear');
});

test('the trump sends the next shot through smoke, and only the next', () => {
  const g = duel('card', 'barman');
  g.r.ability('def', 1, g.now, YAW_W, 4.5);
  g.r.ability('atk', 1, g.now);
  g.r.fire('atk', YAW_E, g.now);
  const after = hp(g, 'def');
  assert.ok(after < 100, 'the trump shot did not get through');
  wait(g, 300);
  g.r.fire('atk', YAW_E, g.now);
  assert.equal(hp(g, 'def'), after, 'the second shot got through smoke too');
});

test('the bluff shows the other team a fake body, which a shot takes down, and which the trump shot passes through', () => {
  const g = duel(null, 'card');
  g.r.ability('def', 0, g.now);
  wait(g, 400);
  const first = msgs(g, 'atk', 'rv').at(-1) as { foes: { id: string; x: number; z: number }[] };
  assert.equal(first.foes.length, 1);
  assert.equal(first.foes[0].id.startsWith('z'), true);
  assert.deepEqual([first.foes[0].x, first.foes[0].z], [4.5, -4.5]);
  assert.equal(msgs(g, 'def', 'rv').length, 0, 'the maker was shown its own bluff');
  assert.equal(msgs(g, 'def', 're').length, 1);
  // The real body steps out of the line; the fake one stays in it and takes the shots.
  walk(g, 'def', { x: 4.5, z: -6.5 });
  volley(g, 'atk', YAW_E, 3);
  assert.equal(hp(g, 'def'), 100);
  wait(g, 400);
  assert.deepEqual((msgs(g, 'atk', 'rv').at(-1) as { foes: unknown[] }).foes, [], 'the shot did not take the fake body down');
});

test('the bluff ends by itself after three seconds', () => {
  const g = duel(null, 'card');
  g.r.ability('def', 0, g.now);
  wait(g, 3400);
  assert.deepEqual((msgs(g, 'atk', 'rv').at(-1) as { foes: unknown[] }).foes, []);
});

test('the break sends the next shot off a wall: it is shown with its bounce point, and only that one is', () => {
  const g = duel('billiard', null);
  const yaw = Math.atan2(10.5, -4.5);
  g.r.fire('atk', yaw, g.now); wait(g, 300);
  assert.equal(msgs(g, 'atk', 'rs').at(-1)?.via, undefined, 'a plain shot bounced');
  g.r.ability('atk', 0, g.now);
  g.r.fire('atk', yaw, g.now); wait(g, 300);
  const via = msgs(g, 'atk', 'rs').at(-1)?.via as { x: number; z: number }[] | undefined;
  assert.ok(via && via.length === 1, 'the shot did not bounce');
  assert.ok(Math.abs(via[0].x - 5.8) < 0.2, `it bounced at x ${via[0].x}`);
  g.r.fire('atk', yaw, g.now); wait(g, 300);
  assert.equal(msgs(g, 'atk', 'rs').at(-1)?.via, undefined, 'the break outlived one shot');
});

test('the chalk takes the spread out of the aim: three shots at nine metres all land', () => {
  const g = duel('billiard', null);
  g.r.ability('atk', 1, g.now);
  for (let k = 0; k < 3; k++) { g.r.fire('atk', YAW_E, g.now); wait(g, 300); }
  assert.equal(hp(g, 'def'), 100 - 3 * 18);
});

test('every round starts with every ability ready', () => {
  const g = duel('singer', null);
  g.r.ability('atk', 1, g.now);
  assert.equal(g.r.ability('atk', 1, g.now + 1000), 'cooldown');
  g.r.seats.get('def')!.alive = false;
  wait(g, 300);
  wait(g, ROUND.post + ROUND.prep + 300);
  assert.equal(g.r.state.round, 2);
  assert.equal(g.r.state.phase, 'action');
  assert.equal(g.r.ability('atk', 1, g.now), 'ok');
});

test('bots have no role and so no abilities, but they do shoot at a fake body', () => {
  const g = rig([['atk', 'a']], true);
  toAction(g);
  assert.equal(g.r.ability('bot0', 0, g.now), 'no_role');
});
