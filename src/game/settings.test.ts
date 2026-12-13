import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARCADE_SETTINGS, MATCHES, pickSettings, settingsOf, type Setting } from './games';
import { partyOpts, PARTY } from './party';
import { puzzleOpts, PUZZLES } from './puzzles';

const SET: Setting[] = [{ id: 'size', title: 'Поле', values: [['8', '8'], ['6', '6']] }, { id: 'clock', title: 'Час', values: [['30', '30'], ['60', '60']] }];

test('a setting the game does not offer falls back to its default, and nothing else gets through', () => {
  assert.deepEqual(pickSettings(SET, { size: '6', clock: '999', extra: 'x' }), { size: '6', clock: '30' });
  assert.deepEqual(pickSettings(SET, null), { size: '8', clock: '30' });
  assert.deepEqual(pickSettings(SET, 'size'), { size: '8', clock: '30' });
  assert.deepEqual(pickSettings(SET, { size: 6 }), { size: '8', clock: '30' }, 'a number is not the value "6"');
  assert.deepEqual(pickSettings([], { size: '6' }), {});
});

test('the three families and the machines read their settings through the same rule', () => {
  assert.deepEqual(settingsOf('chess', { variant: 'fischer', clock: '7' }), { variant: 'fischer', clock: '120' });
  assert.deepEqual(partyOpts('quiz', { topic: 'ua', count: '99' }), { topic: 'ua', count: '10', clock: '20' });
  assert.deepEqual(puzzleOpts('sudoku', { level: 'hard' }), { level: 'hard' });
});

test('every setting of every game has a title, distinct values, and the default first', () => {
  const all: [string, Setting[]][] = [['arcade', ARCADE_SETTINGS], ...Object.entries(MATCHES).map(([g, m]): [string, Setting[]] => [g, m.settings ?? []]), ...Object.entries(PARTY).map(([g, p]): [string, Setting[]] => [g, p.settings ?? []]), ...Object.entries(PUZZLES).map(([g, p]): [string, Setting[]] => [g, p.settings])];
  for (const [game, list] of all) {
    assert.equal(new Set(list.map((s) => s.id)).size, list.length, `${game}: ids differ`);
    for (const s of list) {
      assert.ok(s.title && s.values.length >= 2, `${game}.${s.id} offers a choice`);
      assert.equal(new Set(s.values.map(([v]) => v)).size, s.values.length, `${game}.${s.id}: values differ`);
      assert.ok(s.values.every(([v, label]) => v && label), `${game}.${s.id}: every value has a label`);
    }
  }
});
