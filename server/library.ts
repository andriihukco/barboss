import type { IncomingMessage, ServerResponse } from 'node:http';
import { linesOf, isSynced } from '../src/game/lrc';
import { LIB_BASE, MAX_PLAY } from '../src/game/queue';
import type { Db } from './db';
import type { LibTrack } from './songs';

/** Library songs are ordered in the music machine under this number plus their id. */
export { LIB_BASE, MAX_PLAY };
/** The biggest audio file an admin may upload. */
export const MAX_AUDIO = 12_000_000;

/** What a file really is, from its first bytes (the browser's say-so is not trusted). */
export function sniffAudio(b: Buffer): string | null {
  if (b.length < 16) return null;
  if (b.toString('latin1', 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  if (b.toString('latin1', 0, 4) === 'OggS') return 'audio/ogg';
  if (b.toString('latin1', 4, 8) === 'ftyp') return 'audio/mp4';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WAVE') return 'audio/wav';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'audio/webm';
  return null;
}

export interface Facts { title: string; artist: string; year: number | null; country: string; category: string; for_jukebox: boolean; for_karaoke: boolean; enabled: boolean }
const text = (v: unknown, max: number): string => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
/** The facts of a song as a form sends them, cleaned. @returns null when the title is missing. */
export function facts(v: Record<string, unknown>): Facts | null {
  const title = text(v.title, 120); if (!title) return null;
  const y = Number(v.year), flag = (x: unknown, d: boolean) => (x === undefined || x === null ? d : x === true || x === 'true' || x === '1' || x === 1);
  return { title, artist: text(v.artist, 120), year: Number.isInteger(y) && y >= 1900 && y <= 2100 ? y : null, country: text(v.country, 60), category: text(v.category, 40), for_jukebox: flag(v.for_jukebox, true), for_karaoke: flag(v.for_karaoke, true), enabled: flag(v.enabled, true) };
}

const PUBLIC = 'id, title, artist, year, country, category, duration, for_jukebox, for_karaoke, (lyrics <> \'\') as has_lyrics, synced';
/** Songs players may use. */
export const listPublic = async (db: Db) => (await db.query(`select ${PUBLIC} from public.library_songs where enabled order by artist, title`)).rows;
/** Every song, with its lyrics, for the admin. */
export const listAdmin = async (db: Db) => (await db.query(`select ${PUBLIC}, enabled, lyrics, created_at from public.library_songs order by created_at desc`)).rows;

/** Songs for the music machine's own playlist. */
export async function jukeboxTracks(db: Db): Promise<{ id: string; title: string; artist: string; url: string; duration: number }[]> {
  const { rows } = await db.query('select id, title, artist, duration from public.library_songs where enabled and for_jukebox and duration > 0');
  return rows.map((r) => ({ id: `lib-${r.id}`, title: String(r.title), artist: String(r.artist), url: `/api/library/${r.id}/audio`, duration: Math.min(MAX_PLAY, Number(r.duration)) }));
}

/** One song as the music machine plays it, for the order. @returns null when it is gone or not for the jukebox. */
export async function asHit(db: Db, n: number): Promise<{ n: number; title: string; artist: string; apple: number; url: string; sec: number } | null> {
  const r = (await db.query('select id, title, artist, duration from public.library_songs where id = $1 and enabled and for_jukebox', [n - LIB_BASE])).rows[0];
  return r ? { n, title: String(r.title), artist: String(r.artist), apple: 0, url: `/api/library/${r.id}/audio`, sec: Math.max(10, Math.min(MAX_PLAY, Number(r.duration) || 30)) } : null;
}

/** Lyrics for the karaoke: the lines with their times. */
export async function lyricsOf(db: Db, id: number) {
  const r = (await db.query('select lyrics, duration from public.library_songs where id = $1 and enabled and for_karaoke', [id])).rows[0];
  if (!r) return null;
  const { lines, synced } = linesOf(String(r.lyrics), Number(r.duration) || 180);
  return { lines, synced, duration: Number(r.duration), source: 'BarBoss' };
}

export async function add(db: Db, f: Facts, duration: number, mime: string, data: Buffer): Promise<number> {
  const id = Number((await db.query('insert into public.library_songs (title, artist, year, country, category, duration, for_jukebox, for_karaoke, enabled) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id', [f.title, f.artist, f.year, f.country, f.category, Math.max(0, Math.min(1200, Math.round(duration) || 0)), f.for_jukebox, f.for_karaoke, f.enabled])).rows[0].id);
  await db.query('insert into public.library_audio (song_id, mime, data) values ($1, $2, $3)', [id, mime, data]);
  return id;
}

export async function update(db: Db, id: number, f: Facts, lyrics: string | undefined, duration: number | undefined): Promise<boolean> {
  const l = lyrics === undefined ? null : lyrics.replace(/\r\n?/g, '\n').slice(0, 40000);
  const { rows } = await db.query(`update public.library_songs set title = $2, artist = $3, year = $4, country = $5, category = $6, for_jukebox = $7, for_karaoke = $8, enabled = $9,
    lyrics = coalesce($10, lyrics), synced = case when $10::text is null then synced else $11 end, duration = coalesce($12, duration) where id = $1 returning id`,
  [id, f.title, f.artist, f.year, f.country, f.category, f.for_jukebox, f.for_karaoke, f.enabled, l, l !== null && isSynced(l), duration === undefined ? null : Math.max(0, Math.min(1200, Math.round(duration)))]);
  return rows.length > 0;
}

export const remove = async (db: Db, id: number) => (await db.query('delete from public.library_songs where id = $1 returning id', [id])).rows.length > 0;

/** Sends the audio, with byte ranges: a browser needs them to seek and to start a song in the middle. */
export async function stream(db: Db, id: number, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const head = (await db.query('select a.mime, octet_length(a.data) as size from public.library_audio a join public.library_songs s on s.id = a.song_id where a.song_id = $1 and s.enabled', [id])).rows[0];
  if (!head) { res.statusCode = 404; res.end(); return; }
  const size = Number(head.size), m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
  let from = 0, to = size - 1;
  if (m) {
    if (m[1] === '' && m[2] !== '') { from = Math.max(0, size - Number(m[2])); } else { from = Number(m[1] || 0); if (m[2] !== '') to = Math.min(size - 1, Number(m[2])); }
    if (from > to || from >= size) { res.statusCode = 416; res.setHeader('content-range', `bytes */${size}`); res.end(); return; }
  }
  const part = (await db.query('select substring(data from $2::int for $3::int) as chunk from public.library_audio where song_id = $1', [id, from + 1, to - from + 1])).rows[0].chunk as Buffer;
  res.statusCode = m ? 206 : 200;
  res.setHeader('content-type', String(head.mime)); res.setHeader('accept-ranges', 'bytes'); res.setHeader('content-length', part.length);
  res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('cache-control', 'private, max-age=3600');
  if (m) res.setHeader('content-range', `bytes ${from}-${to}/${size}`);
  res.end(part);
}

/** What plays when nobody has paid: 'all' shuffles every track, 'list' plays the admin's songs in order, 'loop' repeats one song. */
export type BarMode = 'all' | 'list' | 'loop';
export interface BarPlaylist { mode: BarMode; songs: number[]; /** The bar's own music plays; paid songs play either way. */ playing: boolean; /** How loud the music is for everybody, 0 to 100. */ volume: number }
const MODES: BarMode[] = ['all', 'list', 'loop'];
/** The admin's change, as a form sends it, laid over what is saved: every field is optional. @returns null when it makes no sense. */
export function barInput(v: Record<string, unknown>, cur: BarPlaylist): BarPlaylist | null {
  const mode = v.mode === undefined ? cur.mode : MODES.find((m) => m === v.mode);
  const raw = v.songs === undefined ? cur.songs : Array.isArray(v.songs) ? v.songs : null;
  const playing = v.playing === undefined ? cur.playing : typeof v.playing === 'boolean' ? v.playing : null;
  const volume = v.volume === undefined ? cur.volume : Number.isInteger(v.volume) && Number(v.volume) >= 0 && Number(v.volume) <= 100 ? Number(v.volume) : null;
  if (!mode || !raw || playing === null || volume === null) return null;
  const songs = [...new Set(raw.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 200);
  if (mode !== 'all' && !songs.length) return null;
  return { mode, songs: mode === 'loop' ? songs.slice(0, 1) : songs, playing, volume };
}
export async function barGet(db: Db): Promise<BarPlaylist> {
  const r = (await db.query('select mode, songs, playing, volume from public.bar_playlist where one')).rows[0];
  return r ? { mode: r.mode as BarMode, songs: (r.songs as string[]).map(Number), playing: Boolean(r.playing), volume: Number(r.volume) } : { mode: 'all', songs: [], playing: true, volume: 100 };
}
export async function barSet(db: Db, p: BarPlaylist): Promise<void> {
  await db.query('insert into public.bar_playlist (one, mode, songs, playing, volume, updated_at) values (true, $1, $2, $3, $4, now()) on conflict (one) do update set mode = $1, songs = $2, playing = $3, volume = $4, updated_at = now()', [p.mode, p.songs, p.playing, p.volume]);
}
/** What the hall plays when nobody has paid. */
export interface BarSound { mode: BarMode; tracks: LibTrack[]; playing: boolean; volume: number }
/** The chosen songs as the machine plays them, in the admin's order; songs switched off or with no length are skipped. */
export async function barTracks(db: Db): Promise<BarSound> {
  const p = await barGet(db), base = { playing: p.playing, volume: p.volume };
  if (p.mode === 'all' || !p.songs.length) return { mode: 'all', tracks: [], ...base };
  const { rows } = await db.query('select id, title, artist, duration from public.library_songs where id = any($1::bigint[]) and enabled and duration > 0', [p.songs]);
  const by = new Map(rows.map((r) => [Number(r.id), r]));
  const tracks = p.songs.flatMap((id) => { const r = by.get(id); return r ? [{ id: `lib-${id}`, title: String(r.title), artist: String(r.artist), url: `/api/library/${id}/audio`, duration: Math.min(MAX_PLAY, Number(r.duration)) }] : []; });
  return { mode: tracks.length ? p.mode : 'all', tracks, ...base };
}
