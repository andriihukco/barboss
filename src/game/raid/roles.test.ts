import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_STATS, type PlayerStats } from '../ranks';
import { ROLES, ROLE_IDS, abilityOf, abilityReady, assignRoles, resolveRole, roleLock, roleProgress, roleUnlocked, unlockedRoles } from './roles';

const stats = (acts: Record<string, number> = {}, wins: Record<string, number> = {}): PlayerStats => ({ ...EMPTY_STATS, acts, wins });

test('every role has two abilities, each with a name, a line, a cooldown and a duration', () => {
  assert.equal(ROLE_IDS.length, 4);
  const ids = new Set<string>();
  for (const id of ROLE_IDS) {
    const r = ROLES[id];
    assert.equal(r.id, id);
    assert.equal(r.abilities.length, 2);
    for (const a of r.abilities) {
      assert.ok(a.name && a.text);
      assert.ok(a.cooldown > 0 && a.duration > 0);
      assert.ok(!ids.has(a.id), `${a.id} twice`);
      ids.add(a.id);
    }
  }
  assert.equal(ids.size, 8);
});

test('no ability gives health or damage to its owner: only the cocktail heals, and only inside its zone', () => {
  for (const id of ROLE_IDS) for (const a of ROLES[id].abilities) {
    assert.ok(!('hp' in a) && !('damage' in a), a.id);
    if (a.heal !== undefined) { assert.equal(a.id, 'cocktail'); assert.ok(a.radius && a.radius > 0); }
  }
});

test('a role is shut one short of its mark and open at it', () => {
  const cases: [string, 'acts' | 'wins', string, number][] = [['singer', 'acts', 'song_sung', 25], ['barman', 'acts', 'served', 50], ['card', 'acts', 'game_won', 50], ['billiard', 'wins', 'pool', 10]];
  for (const [role, kind, key, n] of cases) {
    const at = (c: number): PlayerStats => (kind === 'acts' ? stats({ [key]: c }) : stats({}, { [key]: c }));
    assert.equal(roleUnlocked(role as never, at(n - 1)), false, `${role} at ${n - 1}`);
    assert.equal(roleUnlocked(role as never, at(n)), true, `${role} at ${n}`);
    assert.equal(roleUnlocked(role as never, at(n + 100)), true);
  }
  assert.deepEqual(roleProgress('singer', stats({ song_sung: 7 })), { have: 7, need: 25 });
});

test('a new player has no role open, and a veteran has all four', () => {
  assert.deepEqual(unlockedRoles(EMPTY_STATS), []);
  assert.deepEqual(unlockedRoles(stats({ song_sung: 99, served: 99, game_won: 99 }, { pool: 99 })), ROLE_IDS);
});

test('the lock line says what is left, in Ukrainian numbers', () => {
  assert.equal(roleLock('singer', stats({ song_sung: 24 })), 'Доспівайте: ще 1 з 25 пісень');
  assert.equal(roleLock('billiard', EMPTY_STATS), 'Вигравайте у більярд: ще 10 з 10 разів');
});

test('a player gets the role they asked for only if it is open to them; junk asks get none', () => {
  const s = stats({ song_sung: 30 });
  assert.equal(resolveRole('singer', s), 'singer');
  assert.equal(resolveRole('barman', s), null);
  for (const junk of [undefined, null, 7, '', 'wizard', {}, '__proto__', 'toString']) assert.equal(resolveRole(junk, s), null);
});

test('in a team a role goes to the first seat that asked for it', () => {
  const vet = stats({ song_sung: 99, served: 99 }), rookie = stats();
  assert.deepEqual(assignRoles(['singer', 'singer', 'barman', 'card'], [vet, vet, vet, rookie]), ['singer', null, 'barman', null]);
  assert.deepEqual(assignRoles(['singer', 'barman'], [rookie, vet]), [null, 'barman']);
  assert.deepEqual(assignRoles([], []), []);
});

test('an ability is looked up by role and slot, and is ready once its time has come', () => {
  assert.equal(abilityOf('singer', 0)?.id, 'shout');
  assert.equal(abilityOf('card', 1)?.id, 'trump');
  assert.equal(abilityOf(null, 0), null);
  assert.equal(abilityOf('singer', 2), null);
  assert.equal(abilityOf('singer', -1), null);
  assert.equal(abilityReady(1000, 999), false);
  assert.equal(abilityReady(1000, 1000), true);
});
