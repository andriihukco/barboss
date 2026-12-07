/** How the music machine and the karaoke lay out the library: the admin's playlists first, then every song, then decades (newest first), then songs with no year. */
export interface ShelfSong { id: number; title: string; artist: string; year: number | null; category: string }
export interface ShelfPlaylist { id: number; name: string; songs: number[] }
export interface Shelf { key: string; name: string; kind: 'playlist' | 'all' | 'decade' | 'none'; /** Song ids, in the order they show. */ ids: number[] }

export const ALL = 'all';
/** 1994 → 1990. */
export const decadeOf = (year: number) => Math.floor(year / 10) * 10;
/** "1990-ті", "2020-ті". */
export const decadeName = (d: number) => `${d}-ті`;
const lower = (s: string) => s.toLocaleLowerCase('uk');
const byName = (a: ShelfSong, b: ShelfSong) => lower(a.artist).localeCompare(lower(b.artist), 'uk') || lower(a.title).localeCompare(lower(b.title), 'uk');

/** The shelves for these songs. Playlists keep the admin's order and show only songs present here; empty shelves are left out. */
export function shelves(songs: ShelfSong[], lists: ShelfPlaylist[]): Shelf[] {
  const have = new Set(songs.map((s) => s.id)), sorted = [...songs].sort(byName);
  const out: Shelf[] = lists.map((p) => ({ key: `p${p.id}`, name: p.name, kind: 'playlist' as const, ids: p.songs.filter((id) => have.has(id)) })).filter((s) => s.ids.length);
  if (sorted.length) out.push({ key: ALL, name: 'Усі пісні', kind: 'all', ids: sorted.map((s) => s.id) });
  const decades = [...new Set(sorted.filter((s) => s.year).map((s) => decadeOf(s.year!)))].sort((a, b) => b - a);
  for (const d of decades) out.push({ key: `d${d}`, name: decadeName(d), kind: 'decade', ids: sorted.filter((s) => s.year && decadeOf(s.year) === d).sort((a, b) => a.year! - b.year! || byName(a, b)).map((s) => s.id) });
  const none = sorted.filter((s) => !s.year);
  if (none.length && decades.length) out.push({ key: 'none', name: 'Без року', kind: 'none', ids: none.map((s) => s.id) });
  return out;
}

/** The genres of a shelf, most songs first, with their counts. Songs with no genre are not a chip. */
export function genres(ids: number[], songs: ShelfSong[]): [string, number][] {
  const by = new Map(songs.map((s) => [s.id, s])), n = new Map<string, number>();
  for (const id of ids) { const g = by.get(id)?.category.trim(); if (g) n.set(g, (n.get(g) ?? 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'uk'));
}

/** The songs to list: a search looks through every song; otherwise the shelf, narrowed to one genre when one is picked. */
export function pickSongs<T extends ShelfSong>(songs: T[], shelf: Shelf | undefined, genre: string, query: string): T[] {
  const by = new Map(songs.map((s) => [s.id, s])), q = lower(query.trim());
  if (q) return [...songs].sort(byName).filter((s) => lower(`${s.title} ${s.artist} ${s.category} ${s.year ?? ''}`).includes(q));
  return (shelf?.ids ?? []).flatMap((id) => { const s = by.get(id); return s && (!genre || s.category.trim() === genre) ? [s] : []; });
}
