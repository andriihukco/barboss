import assert from 'node:assert/strict';
import { test } from 'node:test';
import { genres, pickSongs, shelves, type ShelfSong } from './shelves';

const s = (id: number, title: string, year: number | null, category = '', artist = 'A'): ShelfSong => ({ id, title, artist, year, category });
const songs = [s(1, 'Щедрик', 1916, 'Різдвяна'), s(2, 'Тримай', 2015, 'Поп'), s(3, 'Обійми', 2013, 'Рок'), s(4, 'Без дати', null, 'Поп'), s(5, 'Квітка', 2001, 'Рок'), s(6, 'Плакала', 2018, 'Поп')];

test('shelves: playlists pinned first in the admin order, then every song, decades newest first, then no year', () => {
  const out = shelves(songs, [{ id: 9, name: 'Різдво', songs: [1, 99] }, { id: 8, name: 'Порожній', songs: [77] }]);
  assert.deepEqual(out.map((x) => x.name), ['Різдво', 'Усі пісні', '2010-ті', '2000-ті', '1910-ті', 'Без року']);
  assert.deepEqual(out[0].ids, [1], 'a playlist shows only songs that are here; an empty one is left out');
  assert.deepEqual(out.find((x) => x.name === '2010-ті')!.ids, [3, 2, 6], 'oldest year first inside a decade');
});

test('shelves: with no years at all there is no «Без року», just every song', () => {
  assert.deepEqual(shelves([s(1, 'a', null), s(2, 'b', null)], []).map((x) => x.name), ['Усі пісні']);
  assert.deepEqual(shelves([], [{ id: 1, name: 'x', songs: [1] }]), []);
});

test('genres of a shelf, most songs first; a pick narrows the shelf; a search looks everywhere', () => {
  const ten = shelves(songs, []).find((x) => x.name === '2010-ті')!;
  assert.deepEqual(genres(ten.ids, songs), [['Поп', 2], ['Рок', 1]]);
  assert.deepEqual(pickSongs(songs, ten, 'Поп', '').map((x) => x.id), [2, 6]);
  assert.deepEqual(pickSongs(songs, ten, '', 'щедр').map((x) => x.id), [1], 'search is not limited to the shelf');
  assert.deepEqual(pickSongs(songs, ten, '', '2001').map((x) => x.id), [5], 'a year can be searched');
});
