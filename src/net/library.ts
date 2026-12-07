import { LIB_BASE } from '../game/queue';
import type { Lyrics } from '../ui/lyrics';

/** A song of the bar's own library, as a player sees it. */
export interface LibSong { id: number; title: string; artist: string; year: number | null; country: string; category: string; duration: number; for_jukebox: boolean; for_karaoke: boolean; has_lyrics: boolean; synced: boolean }
export { LIB_BASE };
/** The number the music machine orders this song by. */
export const orderNumber = (s: LibSong) => LIB_BASE + Number(s.id);
export const audioUrl = (s: LibSong) => `/api/library/${s.id}/audio`;
export const sub = (s: LibSong) => [s.artist, s.year, s.country].filter(Boolean).join(' · ');

let cached: Promise<LibSong[]> | null = null, at = 0;
const names = new Map<number, string>();
/** The name of an ordered song by its machine number, from the library already fetched; older numbers are songs of the removed built-in list. */
export const songName = (n: number): string => names.get(n) ?? (n >= LIB_BASE ? 'Пісня бару' : 'Пісня з давнього списку');
/** The library, fetched again when five minutes old, so a new song shows up without reloading the game; a failed fetch is tried again next time. */
export function library(): Promise<LibSong[]> {
  if (Date.now() - at > 300_000) cached = null;
  if (!cached) at = Date.now();
  cached ??= fetch('/api/library').then((r) => (r.ok ? (r.json() as Promise<LibSong[]>) : [])).catch(() => [] as LibSong[])
    // An older server sent ids as strings ("5"): numbers are made here, so 100000 + id never turns into text.
    .then((l) => { const out = l.map((x) => ({ ...x, id: Number(x.id) })); if (!out.length) cached = null; out.forEach((x) => names.set(LIB_BASE + x.id, `${x.title}${x.artist ? `, ${x.artist}` : ''}`)); return out; });
  return cached;
}
export const libraryLyrics = (id: number): Promise<Lyrics | null> => fetch(`/api/library/${id}/lyrics`).then((r) => (r.ok ? (r.json() as Promise<Lyrics>) : null)).catch(() => null);

/** A playlist of the admin's, as a player sees it: only songs players may use, in the admin's order. */
export interface LibPlaylist { id: number; name: string; songs: number[] }
let lists: Promise<LibPlaylist[]> | null = null, listsAt = 0;
/** The playlists, fetched again when five minutes old, like the library. */
export function playlists(): Promise<LibPlaylist[]> {
  if (Date.now() - listsAt > 300_000) lists = null;
  if (!lists) listsAt = Date.now();
  lists ??= fetch('/api/library/playlists').then((r) => (r.ok ? (r.json() as Promise<LibPlaylist[]>) : [])).catch(() => [] as LibPlaylist[]).then((l) => { if (!l.length) lists = null; return l; });
  return lists;
}
