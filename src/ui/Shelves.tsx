import { useMemo, useState } from 'react';
import { genres as genresOf, pickSongs, shelves, type Shelf, type ShelfPlaylist, type ShelfSong } from '../game/shelves';
import './shelves.css';

/** "1 пісня", "3 пісні", "12 пісень". */
export const songCount = (n: number) => { const t = n % 10, h = n % 100; return `${n} ${t === 1 && h !== 11 ? 'пісня' : t >= 2 && t <= 4 && (h < 12 || h > 14) ? 'пісні' : 'пісень'}`; };

/** The library laid out on shelves: which shelf is open, its genres, the search, and the songs to list. */
export function useShelves<T extends ShelfSong>(songs: T[], lists: ShelfPlaylist[]) {
  const all = useMemo(() => shelves(songs, lists), [songs, lists]);
  const [key, setKey] = useState(''), [genre, setGenre] = useState(''), [query, setQuery] = useState('');
  const shelf = all.find((s) => s.key === key) ?? all[0];
  const genres = useMemo(() => (shelf ? genresOf(shelf.ids, songs) : []), [shelf, songs]);
  const rows = useMemo(() => pickSongs(songs, shelf, genre, query), [songs, shelf, genre, query]);
  const pickShelf = (k: string) => { setKey(k); setGenre(''); setQuery(''); };
  return { all, shelf, pickShelf, genres, genre, setGenre, query, setQuery, rows };
}

/**
 * The shelves as a column: the admin's playlists pinned on top, then every song, then decades.
 * On a phone the column folds into one row that scrolls sideways. While searching no shelf is marked: the search looks everywhere.
 */
export function ShelfNav({ shelves: list, current, searching = false, onPick, label = 'Розділи музики' }: { shelves: Shelf[]; current: string | undefined; searching?: boolean; onPick: (key: string) => void; label?: string }) {
  return (
    <nav className="shelf-nav" aria-label={label}>
      <div role="tablist" aria-orientation="vertical" className="shelf-list">
        {list.map((s, i) => (
          <button key={s.key} role="tab" aria-selected={!searching && s.key === current} data-kind={s.kind} data-first={s.kind !== 'playlist' && list[i - 1]?.kind === 'playlist' ? '' : undefined} className="dvd-btn shelf-btn" onClick={() => onPick(s.key)}>
            <span className="shelf-name">{s.name}</span>
            <small className="shelf-count">{s.kind === 'playlist' ? `Плейлист · ${s.ids.length}` : songCount(s.ids.length)}</small>
          </button>
        ))}
      </div>
    </nav>
  );
}

/** The genres of the open shelf; one tap narrows the list, the same tap again shows the whole shelf. Hidden when there is nothing to choose. */
export function GenreChips({ genres, genre, onPick }: { genres: [string, number][]; genre: string; onPick: (g: string) => void }) {
  if (genres.length < 2 && !genre) return null;
  return (
    <div className="shelf-genres" role="group" aria-label="Жанри">
      <button className="dvd-btn shelf-chip" aria-pressed={!genre} onClick={() => onPick('')}>Усі жанри</button>
      {genres.map(([g, n]) => <button key={g} className="dvd-btn shelf-chip" aria-pressed={genre === g} onClick={() => onPick(genre === g ? '' : g)}>{g}<small>{n}</small></button>)}
    </div>
  );
}
