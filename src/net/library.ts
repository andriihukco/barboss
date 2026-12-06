import { LIB_BASE } from '../game/queue';
import type { Lyrics } from '../ui/lyrics';

/** A song of the bar's own library, as a player sees it. */
export interface LibSong { id: number; title: string; artist: string; year: number | null; country: string; category: string; duration: number; for_jukebox: boolean; for_karaoke: boolean; has_lyrics: boolean; synced: boolean }
export { LIB_BASE };
/** The number the music machine orders this song by. */
export const orderNumber = (s: LibSong) => LIB_BASE + s.id;
export const audioUrl = (s: LibSong) => `/api/library/${s.id}/audio`;
export const sub = (s: LibSong) => [s.artist, s.year, s.country].filter(Boolean).join(' · ');

let cached: Promise<LibSong[]> | null = null, at = 0;
/** The library, fetched again when five minutes old, so a new song shows up without reloading the game; a failed fetch is tried again next time. */
export function library(): Promise<LibSong[]> {
  if (Date.now() - at > 300_000) cached = null;
  if (!cached) at = Date.now();
  cached ??= fetch('/api/library').then((r) => (r.ok ? (r.json() as Promise<LibSong[]>) : [])).catch(() => []).then((l) => { if (!l.length) cached = null; return l; });
  return cached;
}
export const libraryLyrics = (id: number): Promise<Lyrics | null> => fetch(`/api/library/${id}/lyrics`).then((r) => (r.ok ? (r.json() as Promise<Lyrics>) : null)).catch(() => null);
