import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STATIONS } from '../src/game/layout';
import { SONGS, songLength } from '../src/game/piano';
import { Halls, type Member } from '../server/halls';

const spot = STATIONS.find((s) => s.id === 'piano0')!.spot;
const setup = () => {
  const got: { t: string; pay?: number; grade?: string }[] = [], paid: string[] = [], halls = new Halls(), t0 = Date.now();
  const m: Member = { card: { nick: null, aura: 0, owned: [] }, id: 'a', uid: 'a', look: {}, last: { x: spot.x, z: spot.z, floor: 'ground' }, hall: 0, send: (t) => got.push(JSON.parse(t)), budget: 12, at: t0 };
  halls.join(m); halls.pianoPay = (_uid, kind) => { paid.push(kind); return Promise.resolve(25); };
  /** Plays the song with every note `gap` ms after the last; `wrong` notes are replaced by a note that is not the right one. */
  const play = (song: typeof SONGS[number], gap: number, wrong = 0, start = true) => {
    let now = t0;
    if (start) halls.receive(m, JSON.stringify({ t: 'ps', song: song.id }), now);
    song.notes.forEach((n, i) => { now += gap; halls.receive(m, JSON.stringify({ t: 'n', m: i < wrong ? n.midi + 1 : n.midi, v: 0.8, on: true }), now); });
    // A wrong note does not move the song on, so the right ones are played again after the wrong ones.
    if (wrong) song.notes.forEach((n) => { now += gap; halls.receive(m, JSON.stringify({ t: 'n', m: n.midi, v: 0.8, on: true }), now); });
  };
  return { got, paid, play };
};
const slow = (s: typeof SONGS[number]) => (songLength(s) * 1000) / s.notes.length;

test('a song played cleanly and at its own pace is paid by the server', async () => {
  const { got, paid, play } = setup(), song = SONGS[0];
  play(song, slow(song) + 5);
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(paid, ['piano_perfect']);
  assert.equal(got.find((m) => m.t === 'pr')?.pay, 25);
});

test('a song rushed through, played without starting, or full of mistakes is not paid', async () => {
  for (const run of [(p: ReturnType<typeof setup>) => p.play(SONGS[0], 30), (p: ReturnType<typeof setup>) => p.play(SONGS[0], slow(SONGS[0]) + 5, 0, false), (p: ReturnType<typeof setup>) => p.play(SONGS[0], slow(SONGS[0]) + 5, 30)]) {
    const p = setup(); run(p); await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(p.paid, []);
  }
});
