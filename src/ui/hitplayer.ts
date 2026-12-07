import type { NowPlaying } from '../game/queue';
import { carolById } from '../game/carols';
import { joinBus, playCarol, setHallVolume, unjoinBus } from './sound';

/** Answer of Apple's public search for one track: a 30-second preview and a page of the whole song. */
export interface Found { url: string; page: string; art: string }
const cache = new Map<number, Promise<Found | null>>();
function lookup(id: number): Promise<Found | null> {
  let p = cache.get(id);
  if (!p) cache.set(id, (p = fetch(`https://itunes.apple.com/lookup?id=${id}&country=ua`).then((r) => r.json() as Promise<{ results: { previewUrl?: string; trackViewUrl: string; artworkUrl100: string }[] }>).then((j) => { const t = j.results[0]; return t?.previewUrl ? { url: t.previewUrl, page: t.trackViewUrl, art: t.artworkUrl100 } : null; }).catch(() => { cache.delete(id); return null; })));
  return p;
}

/** The bar's music is on for everybody; only a player's own choice turns it off, and the browser remembers it. */
function readOff(): boolean { try { return localStorage.getItem('bb-music-off') === '1'; } catch { return false; } }
const saveOff = (off: boolean) => { try { localStorage.setItem('bb-music-off', off ? '1' : '0'); } catch { /* private mode */ } };

export interface Heard { track: NowPlaying; found: Found | null }
let audio: HTMLAudioElement | null = null, tapped = false, now: Heard | null = null, playing = false, ticket = 0, failed = false, muted = readOff();
let carolOff: (() => void) | null = null;
/** When the server's "how far in" arrived: the song is live, so a late start (a blocked autoplay, an unmute) jumps to where the hall is now. */
let heardAt = 0;
function catchUp(a: HTMLAudioElement): void {
  if (!now || now.track.carol) return;
  const at = now.track.ago + (performance.now() - heardAt) / 1000;
  if (Number.isFinite(a.duration) && at < a.duration - 1 && Math.abs(a.currentTime - at) > 1.5) a.currentTime = at;
}
const listeners = new Set<() => void>(), emit = () => listeners.forEach((f) => f());

function element(): HTMLAudioElement {
  if (audio) return audio;
  const a = new Audio(); a.preload = 'auto';
  if (!failed) a.crossOrigin = 'anonymous';
  a.addEventListener('pause', () => { if (!a.ended) { playing = false; emit(); } });
  a.addEventListener('playing', () => { playing = true; emit(); });
  a.addEventListener('ended', () => { playing = false; emit(); });
  audio = a;
  return a;
}
/** Starts the element where the hall's song has got to. */
async function start(a: HTMLAudioElement, url: string, ago: number): Promise<boolean> {
  a.src = url;
  await new Promise<void>((ok) => { a.addEventListener('loadedmetadata', () => ok(), { once: true }); a.addEventListener('error', () => ok(), { once: true }); setTimeout(ok, 4000); });
  if (Number.isFinite(a.duration) && ago < a.duration - 1) a.currentTime = ago; else if (Number.isFinite(a.duration)) return false;
  if (muted) return true;
  try {
    await a.play();
    if (!tapped) { tapped = true; try { joinBus(a, (on) => { if (on) a.pause(); else if (now && !muted) void a.play().catch(() => undefined); }); } catch { /* plays without the wall filter */ } }
    return true;
  } catch (e) {
    // The browser holds the sound back until the first tap or key: ask again then, and do not treat it as a failure.
    if ((e as Error).name === 'NotAllowedError') { const go = () => { removeEventListener('pointerdown', go); removeEventListener('keydown', go); if (now && !muted && a.paused) { catchUp(a); } if (now && !muted && a.paused) void a.play().then(() => { if (!tapped) { tapped = true; try { joinBus(a, (on) => { if (on) a.pause(); else if (now && !muted) void a.play().catch(() => undefined); }); } catch { /* no wall filter */ } } }).catch(() => undefined); }; addEventListener('pointerdown', go); addEventListener('keydown', go); return true; }
    return false;
  }
}

/** The music machine is the hall's: the server says what plays and how far in it is, and every browser follows. */
export const jukebox = {
  get now() { return now; },
  get playing() { return playing; },
  get muted() { return muted; },
  subscribe(f: () => void) { listeners.add(f); return () => void listeners.delete(f); },
  /** Follows what the server says plays now; the same track is not restarted. */
  async follow(t: NowPlaying | null): Promise<void> {
    if (!t) return jukebox.stop();
    if (now?.track.key === t.key) return;
    const got = performance.now();
    if (t.carol) return jukebox.carol(t);
    const mine = ++ticket, found = t.src === 'paid' && t.apple ? await lookup(t.apple) : null, url = t.url ?? found?.url;
    if (mine !== ticket) return;
    now = { track: t, found }; heardAt = got; emit();
    const a = element();
    if (!url) { a.pause(); return; }
    if (!(await start(a, url, t.ago)) && !muted && !failed && !tapped) {
      // No cross-origin permission: start over without the wall filter.
      failed = true; a.remove(); audio = null; const b = element(); await start(b, url, t.ago);
    }
    emit();
  },
  /** A Christmas song: the browser plays it itself, in bells, from where the hall has got to. */
  carol(t: NowPlaying): void {
    ticket++; audio?.pause(); carolOff?.(); carolOff = null;
    now = { track: t, found: null }; playing = false;
    const c = carolById(t.carol ?? '');
    if (c && !muted) { carolOff = playCarol(c, t.ago); playing = true; }
    emit();
  },
  /** The admin's volume for everybody in the hall, 0 to 1. Before the first tap the song is not on the sound bus yet, so the element itself is turned down. */
  hall(v: number): void { setHallVolume(v); if (audio && !tapped) audio.volume = Math.min(1, Math.max(0, v)); },
  /** The player's own switch: silence this browser, or hear the machine again. */
  toggle(): void {
    muted = !muted; saveOff(muted);
    if (now?.track.carol) { carolOff?.(); carolOff = null; playing = false; if (!muted) jukebox.carol(now.track); else emit(); return; }
    if (muted) audio?.pause();
    else if (audio && now) { const a = audio; catchUp(a); void (async () => { await a.play().catch(() => undefined); if (!tapped && !a.paused) { tapped = true; try { joinBus(a, (on) => { if (on) a.pause(); else if (now && !muted) void a.play().catch(() => undefined); }); } catch { /* without the filter */ } } })(); }
    emit();
  },
  stop(): void { ticket++; audio?.pause(); carolOff?.(); carolOff = null; now = null; playing = false; emit(); },
  dispose(): void { jukebox.stop(); unjoinBus(); },
};
