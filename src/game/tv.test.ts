import test from 'node:test';
import assert from 'node:assert/strict';
import { tvAt, tvVideos, tvUnknownLists } from './tv';
import { TvClock } from '../../server/tv';

const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', C = 'ccccccccccc';
test('the channel moves on through videos of known length and wraps round', () => {
  const len = { [A]: 10, [B]: 20, [C]: 30 };
  assert.deepEqual(tvAt([A, B, C], len, 0, 0), { id: A, n: 0, at: 0 });
  assert.deepEqual(tvAt([A, B, C], len, 0, 35), { id: C, n: 2, at: 5 });
  assert.deepEqual(tvAt([A, B, C], len, 0, 65), { id: A, n: 0, at: 5 });
  assert.equal(tvAt([], {}, 0, 5), null);
});
test('a video of unknown length runs until somebody reports its end', () => {
  assert.deepEqual(tvAt([A, B], {}, 0, 500), { id: A, n: 0, at: 500 });
});
test('a playlist stands for the videos reported for it, and is asked for until then', () => {
  const links = ['https://youtu.be/' + A, 'https://www.youtube.com/playlist?list=PLabcdefghijkl'];
  assert.deepEqual(tvVideos(links, {}), [A]);
  assert.deepEqual(tvUnknownLists(links, {}), ['PLabcdefghijkl']);
  assert.deepEqual(tvVideos(links, { PLabcdefghijkl: [B, C] }), [A, B, C]);
});
test('the clock: an end report moves everybody on once, a false early end does nothing', () => {
  const t = new TvClock(), links = ['https://youtu.be/' + A, 'https://youtu.be/' + B];
  t.set(links, 0);
  t.report({ duration: { id: A, sec: 100 } }, 1000);
  assert.deepEqual(t.view(50_000).now, { id: A, n: 0, at: 50 });
  t.report({ ended: B }, 51_000);
  assert.equal(t.view(51_000).now?.id, A);
  t.report({ ended: A }, 100_000);
  assert.deepEqual(t.view(100_000).now, { id: B, n: 1, at: 0 });
  t.report({ ended: A }, 100_500);
  assert.equal(t.view(100_500).now?.id, B);
});
test('the clock ignores a length for a video not on the channel and a second word about a length', () => {
  const t = new TvClock();
  t.set(['https://youtu.be/' + A], 0);
  t.report({ duration: { id: C, sec: 10 } }, 0); t.report({ duration: { id: A, sec: 100 } }, 0); t.report({ duration: { id: A, sec: 5 } }, 0);
  assert.equal(t.view(90_000).now?.at, 90);
});
test('the clock learns a playlist only when it is on the channel', () => {
  const t = new TvClock();
  t.set(['https://www.youtube.com/playlist?list=PLabcdefghijkl'], 0);
  assert.deepEqual(t.view(0).ask, ['PLabcdefghijkl']);
  t.report({ list: { id: 'PLzzzzzzzzzzzz', ids: [A] } }, 0);
  assert.equal(t.view(0).now, null);
  t.report({ list: { id: 'PLabcdefghijkl', ids: [A, B, 'bad'] } }, 0);
  assert.deepEqual(t.view(0).ask, []);
  assert.equal(t.view(0).now?.id, A);
});
test('the clock learns a playlist from the feed once a minute, and a longer report replaces it', async () => {
  const t = new TvClock(); let asked = 0;
  t.set(['https://www.youtube.com/playlist?list=PLabcdefghijkl'], 0);
  await t.learnLists(0, () => { asked++; return Promise.resolve([]); });
  await t.learnLists(30_000, () => { asked++; return Promise.resolve([A]); });
  assert.equal(asked, 1);
  await t.learnLists(61_000, () => { asked++; return Promise.resolve([A]); });
  assert.equal(t.view(0).now?.id, A);
  t.report({ list: { id: 'PLabcdefghijkl', ids: [A, B, C] } }, 0);
  assert.deepEqual(t.view(0).videos, [A, B, C]);
});
