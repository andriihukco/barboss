import { HITS, type Hit } from '../game/hits';
import { track } from '../game/stats';
import { joinBus, unjoinBus } from './sound';

/** Answer of Apple's public search for one track: a 30-second preview and a page of the whole song. */
export interface Found { url: string; page: string; art: string }
const cache = new Map<number, Promise<Found | null>>();
function lookup(id: number): Promise<Found | null> {
  let p = cache.get(id);
  if (!p) cache.set(id, (p = fetch(`https://itunes.apple.com/lookup?id=${id}&country=ua`).then((r) => r.json() as Promise<{ results: { previewUrl?: string; trackViewUrl: string; artworkUrl100: string }[] }>).then((j) => { const t = j.results[0]; return t?.previewUrl ? { url: t.previewUrl, page: t.trackViewUrl, art: t.artworkUrl100 } : null; }).catch(() => { cache.delete(id); return null; })));
  return p;
}

export interface Now { hit: Hit; found: Found }
let audio: HTMLAudioElement | null = null, tapped = false, now: Now | null = null, playing = false, queue: Hit[] = HITS, ticket = 0, failed = false;
const listeners = new Set<() => void>(), emit = () => listeners.forEach((f) => f());

function element(): HTMLAudioElement {
  if (audio) return audio;
  const a = new Audio(); a.preload = 'auto';
  if (!failed) a.crossOrigin = 'anonymous';
  a.addEventListener('ended', () => { playing = false; emit(); next(1); });
  a.addEventListener('pause', () => { if (!a.ended) { playing = false; emit(); } });
  a.addEventListener('playing', () => { playing = true; emit(); });
  audio = a;
  return a;
}
/** The next song of the list that has a preview. */
function next(step: 1 | -1): void {
  if (!now) return;
  const from = queue.findIndex((h) => h.n === now!.hit.n);
  for (let i = 1; i <= queue.length; i++) { const h = queue[(from + i * step + queue.length * 2) % queue.length]; if (h.apple) return void jukebox.play(h, queue); }
}

export const jukebox = {
  get now() { return now; },
  get playing() { return playing; },
  playable: (h: Hit) => h.apple > 0,
  subscribe(f: () => void) { listeners.add(f); return () => void listeners.delete(f); },
  /** Plays the preview of a hit; when it ends, the next one of `list` follows. */
  async play(h: Hit, list: Hit[] = HITS): Promise<boolean> {
    if (!h.apple) return false;
    const mine = ++ticket; queue = list;
    const found = await lookup(h.apple);
    if (mine !== ticket) return false;
    if (!found) return false;
    const a = element();
    a.src = found.url; now = { hit: h, found };
    try {
      await a.play();
      if (!tapped) { tapped = true; try { joinBus(a, (on) => { if (on) a.pause(); else if (now) void a.play().catch(() => undefined); }); } catch { /* plays without the wall filter */ } }
    } catch {
      // No cross-origin permission: start over without the filter.
      if (!failed && !tapped) { failed = true; a.remove(); audio = null; const b = element(); b.src = found.url; try { await b.play(); } catch { return false; } } else return false;
    }
    track.song(h.n); emit();
    return true;
  },
  toggle(): void { if (!audio || !now) return; if (audio.paused) void audio.play().catch(() => undefined); else audio.pause(); },
  next: () => next(1), prev: () => next(-1),
  stop(): void { ticket++; audio?.pause(); now = null; playing = false; emit(); },
  dispose(): void { jukebox.stop(); unjoinBus(); },
};
