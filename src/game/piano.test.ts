import assert from 'node:assert/strict';
import test from 'node:test';
import { HIGHEST, LOWEST, SONGS, frequency, isBlack, noteName, songLength, songRange } from './piano';

test('A above middle C is 440 Hz and an octave doubles it', () => {
  assert.equal(frequency(69), 440);
  assert.ok(Math.abs(frequency(81) - 880) < 1e-9);
  assert.equal(noteName(60), 'C4');
  assert.equal(noteName(61, true), 'До♯4');
  assert.ok(isBlack(61) && !isBlack(60));
});
test('every song fits the keyboard and has a name, a tempo and a length', () => {
  assert.ok(SONGS.length >= 8);
  assert.equal(new Set(SONGS.map((s) => s.id)).size, SONGS.length);
  for (const s of SONGS) {
    const [lo, hi] = songRange(s);
    assert.ok(lo >= LOWEST && hi <= HIGHEST, `${s.id} is off the keyboard`);
    assert.ok(s.title && s.by && s.bpm >= 60 && s.bpm <= 200 && s.notes.length >= 8, s.id);
    assert.ok(s.notes.every((x) => Number.isInteger(x.midi) && x.beats > 0));
    assert.ok(songLength(s) > 5 && songLength(s) < 240, `${s.id} length`);
  }
});
