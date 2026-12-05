/** Real song lyrics and a real 30-second preview of any song, fetched only when somebody picks it. Nothing is stored in the game. */
export interface Line { t: number; text: string }
export interface Lyrics { lines: Line[]; synced: boolean; duration: number; source: string }
export interface Preview { title: string; artist: string; url: string; art: string; seconds: number }

/** LRCLIB: an open lyrics database with time stamps (lrclib.net). Not every song is in it, especially Ukrainian ones. */
const LRC = 'https://lrclib.net/api';
interface LrcRow { trackName: string; artistName: string; duration: number; plainLyrics?: string | null; syncedLyrics?: string | null }

export function parseLrc(text: string): Line[] {
  const out: Line[] = [];
  for (const row of text.split('\n')) {
    const stamps = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const words = row.replace(/\[[^\]]*\]/g, '').trim();
    if (!stamps.length || !words) continue;
    for (const s of stamps) out.push({ t: Number(s[1]) * 60 + Number(s[2]), text: words });
  }
  return out.sort((a, b) => a.t - b.t);
}

function lyricsOf(r: LrcRow): Lyrics | null {
  if (r.syncedLyrics) { const lines = parseLrc(r.syncedLyrics); if (lines.length > 3) return { lines, synced: true, duration: r.duration, source: 'LRCLIB' }; }
  if (r.plainLyrics) {
    const rows = r.plainLyrics.split('\n').map((s) => s.trim()).filter(Boolean);
    if (rows.length > 3) return { lines: rows.map((text, i) => ({ t: (i * r.duration) / rows.length, text })), synced: false, duration: r.duration, source: 'LRCLIB' };
  }
  return null;
}
const first = (artist: string) => artist.split(/,|&| та | і | feat\.?/i)[0].trim();

export async function findLyrics(title: string, artist: string, seconds = 0): Promise<Lyrics | null> {
  const get = async (path: string, q: Record<string, string>) => { try { const r = await fetch(`${LRC}/${path}?${new URLSearchParams(q)}`); return r.ok ? ((await r.json()) as unknown) : null; } catch { return null; } };
  const exact = await get('get', { track_name: title, artist_name: first(artist), ...(seconds ? { duration: String(Math.round(seconds)) } : {}) }) as LrcRow | null;
  const a = exact && lyricsOf(exact); if (a?.synced) return a;
  const list = (await get('search', { q: `${title} ${first(artist)}` })) as LrcRow[] | null;
  const rows = (list ?? []).filter((r) => r.syncedLyrics || r.plainLyrics);
  const best = rows.find((r) => r.syncedLyrics) ?? rows[0];
  return (best && lyricsOf(best)) || a || null;
}

interface Apple { primaryGenreName?: string; trackName: string; artistName: string; previewUrl?: string; artworkUrl100: string; trackTimeMillis?: number }
const toPreview = (t: Apple): Preview | null => t.previewUrl ? { title: t.trackName, artist: t.artistName, url: t.previewUrl, art: t.artworkUrl100, seconds: (t.trackTimeMillis ?? 0) / 1000 } : null;

export type Region = 'ua' | 'world';
/** No Russian music: letters only Russian uses, plain Russian words, Russian genres, and the best-known Russian acts (also spelled in Latin). */
const RUSSIAN = /[ыэъёЫЭЪЁ]|russian|русск|шансон/i;
const ACTS = /Руки Вверх|Ruki Vverkh|Little Big|Баста|Basta|Ленинград|Leningrad|Сплин|Splean|Splin|ДДТ|Звери|Zveri|Машина времени|Тимати|Timati|Моргенштерн|Morgenstern|Morgenshtern|Элджей|Макс Корж|Max Korzh|Maks Korzh|Шаман|Shaman|Любэ|Lyube|Мумий Тролль|Mumiy Troll|Земфира|Zemfira|Пугачёв|Pugacheva|Билан|Bilan|Гагарина|Gagarina|Монеточка|Monetochka|Zivert|Miyagi|Скриптонит|Scriptonite|Егор Крид|Egor Kreed|Dabro|Burito|Тима Белорусских|Би-2|Bi-2|Наутилус|Nautilus|Агата Кристи|Лазарев|Lazarev|Киркоров|Kirkorov|Лепс|Leps|Меладзе|Meladze|Брежнева|Brezhneva|Нюша|Nyusha|Ёлка|Elka|Netta|Кино$/i;
const WORDS = new Set('что тебя меня мне это когда если нет уже ещё только тобой тебе мой твой всё где почему любовь ночь город дорога сердце жизнь вместе тебя́ нас вас они были будет можно нельзя хочу хочешь люблю'.split(' '));
const russianWords = (t: string) => t.toLowerCase().split(/[^а-яіїєґё]+/).some((w) => WORDS.has(w));
const allowed = (title: string, artist: string, genre = '') => !RUSSIAN.test(`${title} ${artist} ${genre}`) && !ACTS.test(artist) && !russianWords(title);
const clean = (t: Apple) => allowed(t.trackName, t.artistName, t.primaryGenreName);
const cyr = (t: Apple) => /[\u0400-\u04FF]/.test(`${t.trackName} ${t.artistName}`);

/** Apple's public search: Ukrainian music (the Ukrainian store, Cyrillic titles) or the world's hits (the US store, Latin titles). */
export async function searchSongs(q: string, region: Region = 'ua'): Promise<Preview[]> {
  try {
    const r = await fetch(`https://itunes.apple.com/search?${new URLSearchParams({ term: q, country: region === 'ua' ? 'ua' : 'us', media: 'music', entity: 'song', limit: '30' })}`);
    return ((await r.json()) as { results: Apple[] }).results.filter((t) => clean(t) && (region === 'ua' ? cyr(t) : !cyr(t))).slice(0, 14).map(toPreview).filter((p): p is Preview => !!p);
  } catch { return []; }
}
export async function previewById(id: number, country: 'ua' | 'us' = 'ua'): Promise<Preview | null> {
  try { const r = await fetch(`https://itunes.apple.com/lookup?id=${id}&country=${country}`); const t = ((await r.json()) as { results: Apple[] }).results[0]; return t ? toPreview(t) : null; } catch { return null; }
}

export interface Charted { id: number; title: string; artist: string; art: string }
/** What the world is listening to right now: Apple's public top-songs chart, with the same Russian filter as the search. */
export async function chartNow(): Promise<Charted[]> {
  try {
    const r = await fetch('https://itunes.apple.com/us/rss/topsongs/limit=60/json');
    const e = ((await r.json()) as { feed: { entry?: { 'im:name': { label: string }; 'im:artist': { label: string }; 'im:image': { label: string }[]; id: { attributes: { 'im:id': string } } }[] } }).feed.entry ?? [];
    return e.map((x) => ({ id: Number(x.id.attributes['im:id']), title: x['im:name'].label, artist: x['im:artist'].label, art: x['im:image'].at(-1)?.label ?? '' })).filter((c) => c.id && allowed(c.title, c.artist)).slice(0, 40);
  } catch { return []; }
}

/** Pitch of a voice by autocorrelation: its frequency and how clean it is (0 to 1). */
export function pitch(buf: Float32Array, rate: number): { hz: number; clarity: number } {
  const n = buf.length, lo = Math.floor(rate / 900), hi = Math.floor(rate / 80);
  let best = 0, at = 0, e0 = 0;
  for (let i = 0; i < n - hi; i++) e0 += buf[i] * buf[i];
  if (e0 < 1e-6) return { hz: 0, clarity: 0 };
  for (let lag = lo; lag <= hi; lag++) {
    let s = 0, e1 = 0;
    for (let i = 0; i < n - hi; i++) { s += buf[i] * buf[i + lag]; e1 += buf[i + lag] * buf[i + lag]; }
    const c = s / Math.sqrt(e0 * e1 + 1e-9);
    if (c > best) { best = c; at = lag; }
  }
  return { hz: at ? rate / at : 0, clarity: best };
}
