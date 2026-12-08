import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACHIEVEMENT_COUNT, AURA, EMPTY_STATS, achievements, auraLine, badgesOf, levelOf, plural, xpOf } from './ranks';

test('has a lot of achievements, each with its own id', () => {
    const list = achievements(EMPTY_STATS);
    assert.ok(ACHIEVEMENT_COUNT > 100);
    assert.equal(new Set(list.map((a) => a.id)).size, list.length);
    assert.equal(list.every((a) => !a.got), true);
  });
test('counts floors, matches and one-offs', () => {
    const s = { ...EMPTY_STATS, acts: { floor_upper: 1, floor_basement: 1, match_played: 10 } };
    const got = new Set(achievements(s).filter((a) => a.got).map((a) => a.id));
    assert.equal(got.has('upper_1'), true);
    assert.equal(got.has('match_10'), true);
    assert.equal(got.has('explorer'), true);
    assert.equal(got.has('match_50'), false);
  });
test('levels grow with experience', () => {
    assert.equal(levelOf(0).level, 1);
    assert.equal(levelOf(50).level, 2);
    assert.equal(levelOf(149).level, 2);
    assert.equal(levelOf(150).level, 3);
    assert.equal(xpOf({ ...EMPTY_STATS, days: 2, aura: 5 }), 70); // 2 achievements (a day in, 5 aura) + 2 days + 5 aura
  });
test('gives badges', () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    assert.deepEqual(badgesOf({ ...EMPTY_STATS, admin: true, vip: true, since: '2026-12-05T00:00:00Z' }, now), ['admin', 'vip', 'newcomer']);
    assert.deepEqual(badgesOf({ ...EMPTY_STATS, since: '2026-01-01T00:00:00Z', days: 10 }, now), ['regular']);
  });
test('words aura changes in Ukrainian', () => {
    assert.equal(auraLine(1), '+1 аура');
    assert.equal(auraLine(2), '+2 аури');
    assert.equal(auraLine(-5), '−5 аур');
    assert.equal(plural(11, ['a', 'b', 'c']), 'c');
  });
test('has both gains and losses', () => {
    assert.equal(Object.values(AURA).some((r) => r.delta < 0), true);
    assert.equal(Object.values(AURA).every((r) => r.cap > 0), true);
  });

test('counts Задзеркалля: rooms, finds, the chest and a full pantry', () => {
    const acts = { maze_room: 12, maze_find: 25, find_chest: 1, 'find_star-cherry': 3, 'find_silver-mint': 1, 'find_night-lime': 1, 'find_fire-pepper': 1 };
    let got = new Set(achievements({ ...EMPTY_STATS, acts }).filter((a) => a.got).map((a) => a.id));
    assert.equal(got.has('maze_10'), true);
    assert.equal(got.has('finds_25'), true);
    assert.equal(got.has('chest'), true);
    assert.equal(got.has('pantry'), false);
    got = new Set(achievements({ ...EMPTY_STATS, acts: { ...acts, 'find_gold-honey': 1 } }).filter((a) => a.got).map((a) => a.id));
    assert.equal(got.has('pantry'), true);
  });
