import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanLinks, playerSrc, readLink } from '../src/game/tv';

const A = 'dQw4w9WgXcQ', B = 'aBcDeFgHiJk', LIST = 'PL0123456789abcdef';

test('the television reads the usual kinds of YouTube address', () => {
  for (const line of [`https://youtu.be/${A}`, `youtube.com/watch?v=${A}&list=${LIST}`, `https://www.youtube.com/shorts/${A}`]) assert.deepEqual(readLink(line), { video: A });
  assert.deepEqual(readLink(`https://www.youtube.com/playlist?list=${LIST}`), { list: LIST });
});

test('the television refuses anything else', () => {
  for (const line of ['', 'hello', 'javascript:alert(1)', `https://evil.example/watch?v=${A}`, 'https://youtu.be/short', 'https://www.youtube.com/playlist?list=a"b']) assert.equal(readLink(line), null);
  assert.deepEqual(cleanLinks('not a list'), []);
});

test('links keep their order, without repeats', () => {
  assert.deepEqual(cleanLinks([`youtu.be/${B}`, 'junk', `https://youtube.com/watch?v=${A}`, `https://youtu.be/${B}`]), [`https://youtu.be/${B}`, `https://youtu.be/${A}`]);
});

test('the player address loops the videos or the playlist', () => {
  assert.equal(playerSrc([]), null);
  assert.ok(playerSrc([`https://youtu.be/${A}`])!.includes(`/embed/${A}?playlist=${A}&`));
  assert.ok(playerSrc([`https://youtu.be/${A}`, `https://youtu.be/${B}`])!.includes(`/embed/${A}?playlist=${B}&`));
  assert.ok(playerSrc([`https://www.youtube.com/playlist?list=${LIST}`])!.includes(`videoseries?list=${LIST}`));
});
