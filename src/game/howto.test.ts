import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MATCHES, SOLO } from './games';
import { howTo } from './howto';
import { PARTY } from './party';
import { PUZZLES } from './puzzles';

test('every game of the launcher has help: an aim, controls and how it is won', () => {
  const ids = [...Object.keys(SOLO), ...Object.keys(MATCHES), ...Object.keys(PARTY), ...Object.keys(PUZZLES)];
  assert.equal(new Set(ids).size, ids.length, 'ids do not repeat between families');
  for (const id of ids) {
    const h = howTo(id);
    assert.ok(h, id);
    assert.ok(h.goal && h.win && h.controls.length > 0 && h.controls.every(Boolean), `${id} has all the parts`);
  }
  assert.equal(howTo('nothing'), null);
});

test('the help of a table game against people does not tell the player about the table clock that the computer game does not have', () => {
  for (const id of Object.keys(MATCHES)) assert.ok(!howTo(id)!.tips.some((t) => /таймер/.test(t)), id);
});
