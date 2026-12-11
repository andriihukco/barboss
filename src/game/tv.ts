/** The lounge television: YouTube links the admin chose. Only links read here are ever stored or played. */
export interface TvConfig { enabled: boolean; links: string[] }
export const TV_MAX = 100;
const VIDEO = /^[\w-]{11}$/, LIST = /^(PL|UU|OL|FL)[\w-]{10,60}$/, HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtube-nocookie.com']);

/** One pasted line as its video or playlist. @returns null for anything that is not a YouTube address. */
export function readLink(line: string): { video: string } | { list: string } | null {
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(line.trim()) ? line.trim() : `https://${line.trim()}`); } catch { return null; }
  if (!HOSTS.has(u.hostname)) return null;
  const list = u.searchParams.get('list') ?? '';
  if (u.pathname === '/playlist') return LIST.test(list) ? { list } : null;
  const video = u.hostname === 'youtu.be' ? u.pathname.slice(1) : u.pathname === '/watch' ? u.searchParams.get('v') ?? '' : /^\/(?:shorts|embed|live)\/([^/]+)/.exec(u.pathname)?.[1] ?? '';
  return VIDEO.test(video) ? { video } : null;
}

/** The lines as stored: whole addresses, in the admin's order, without repeats or anything unreadable. */
export function cleanLinks(lines: unknown): string[] {
  if (!Array.isArray(lines)) return [];
  const out = new Set<string>();
  for (const line of lines) {
    const l = typeof line === 'string' && line.length < 300 ? readLink(line) : null;
    if (l) out.add('list' in l ? `https://www.youtube.com/playlist?list=${l.list}` : `https://youtu.be/${l.video}`);
  }
  return [...out].slice(0, TV_MAX);
}

/** The player's address: a playlist if one is given, otherwise the videos one after another, round and round. @returns null with nothing to show. */
export function playerSrc(links: string[]): string | null {
  const read = links.map(readLink).filter((l) => l !== null), list = read.find((l) => 'list' in l);
  const base = 'https://www.youtube-nocookie.com/embed/', rest = 'autoplay=1&loop=1&rel=0&playsinline=1&enablejsapi=1';
  if (list && 'list' in list) return `${base}videoseries?list=${list.list}&${rest}`;
  const ids = read.flatMap((l) => ('video' in l ? [l.video] : []));
  if (!ids.length) return null;
  // YouTube loops only a playlist, so a single video is a playlist of itself.
  return `${base}${ids[0]}?playlist=${(ids.length > 1 ? ids.slice(1) : ids).join(',')}&${rest}`;
}

/** The channel as everybody sees it: which video, and how far into it. */
export interface TvNow { id: string; n: number; at: number }
/** What a browser tells the server about the video it is playing (the server cannot ask YouTube without a key). */
export interface TvReport { ended?: string; duration?: { id: string; sec: number }; list?: { id: string; ids: string[] } }
export const TV_MIN_SEC = 3, TV_MAX_SEC = 14_400;

/** Every video of the channel in the order of the admin's lines; a playlist stands for the videos a browser reported for it. */
export function tvVideos(links: string[], lists: Record<string, string[]>): string[] {
  const out: string[] = [];
  for (const line of links) {
    const l = readLink(line);
    if (!l) continue;
    if ('video' in l) out.push(l.video); else out.push(...(lists[l.list] ?? []));
  }
  return out;
}
/** The playlists among the links that nobody has described yet. */
export function tvUnknownLists(links: string[], lists: Record<string, string[]>): string[] {
  return links.flatMap((line) => { const l = readLink(line); return l && 'list' in l && !lists[l.list] ? [l.list] : []; });
}

/**
 * The picture of the channel at a moment, as if one tape has been rolling since `since` (seconds) from video `from`.
 * Videos of unknown length are taken as running until a browser reports their end. @returns null with nothing to show.
 */
export function tvAt(videos: string[], length: Record<string, number>, from: number, since: number): TvNow | null {
  if (!videos.length) return null;
  let n = ((from % videos.length) + videos.length) % videos.length, at = Math.max(0, since);
  for (let i = 0; i < videos.length; i++) {
    const len = length[videos[n]!];
    if (len === undefined || at < len) break;
    at -= len; n = (n + 1) % videos.length;
  }
  return { id: videos[n]!, n, at };
}

/** What the server says about the channel: the admin's setting and what is on air now. */
export interface TvView extends TvConfig { now: TvNow | null; ask: string[]; videos: string[] }
