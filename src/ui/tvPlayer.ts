import { useSyncExternalStore } from 'react';
import { post } from '../net/api';
import type { TvReport, TvView } from '../game/tv';
import { quad } from './quad';

/** The corners of the television glass on the stage in pixels, clockwise from the top left, and how far the viewer is from it in metres. */
export interface TvScreen { pts: [number, number][]; dist: number }
export interface TvSnap {
  status: 'off' | 'loading' | 'on' | 'empty' | 'error';
  /** Watching what the whole bar watches. Any move of your own (pause, skip, seek) leaves the broadcast until you return. */
  live: boolean; playing: boolean; muted: boolean; volume: number; time: number; length: number; index: number; count: number;
  /** The picture has just changed: the screen shows snow for a moment. */
  glitch: boolean;
}
const OFF: TvSnap = { status: 'off', live: true, playing: false, muted: false, volume: 0.7, time: 0, length: 0, index: 0, count: 0, glitch: false };

interface YTPlayer {
  loadVideoById(o: { videoId: string; startSeconds?: number }): void; playVideo(): void; pauseVideo(): void; seekTo(s: number, ahead: boolean): void;
  setVolume(v: number): void; mute(): void; unMute(): void; getCurrentTime(): number; getDuration(): number; getPlaylist(): string[] | null;
  getVideoData(): { video_id: string }; destroy(): void;
}
interface YTApi { Player: new (el: HTMLElement, o: { host: string; videoId?: string; playerVars: Record<string, string | number>; events: { onReady?: () => void; onStateChange?: (e: { data: number }) => void; onError?: () => void } }) => YTPlayer }
declare global { interface Window { YT?: YTApi; onYouTubeIframeAPIReady?: () => void } }

let apiReady: Promise<YTApi> | null = null;
const youtube = (): Promise<YTApi> => apiReady ??= new Promise((ok, no) => {
  if (window.YT?.Player) return ok(window.YT);
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
  window.onYouTubeIframeAPIReady = () => ok(window.YT!); s.onerror = () => { apiReady = null; no(new Error('youtube')); };
  document.head.append(s);
});
/** The wall picture is a little larger than the glass: the set's frame (drawn over it) hides the rim, so no gap shows. */
const swell = (p: [number, number][]): [number, number][] => { const cx = p.reduce((a, q) => a + q[0], 0) / 4, cy = p.reduce((a, q) => a + q[1], 0) / 4; return p.map(([x, y]) => [cx + (x - cx) * 1.06, cy + (y - cy) * 1.06]); };
const HOST = 'https://www.youtube-nocookie.com', ENDED = 0, PLAYING = 1, PAUSED = 2;
const read = (k: string, d: number): number => { try { const v = Number(localStorage.getItem(k)); return localStorage.getItem(k) === null || !Number.isFinite(v) ? d : v; } catch { return d; } };
const save = (k: string, v: number) => { try { localStorage.setItem(k, String(v)); } catch { /* private mode: the level holds until the page closes */ } };

/**
 * The one television player of the page. Where it plays is decided by whoever wants it: the lounge wall, or the glass of the open set.
 * In the broadcast it follows the clock of the server, so every viewer sees the same moment of the same video.
 */
class Tv {
  snap: TvSnap = OFF;
  /** The element the player lives in: it is never moved, so the video never reloads. */
  readonly slot = typeof document === 'undefined' ? (null as unknown as HTMLElement) : document.createElement('div');
  layer: HTMLElement | null = null;
  private subs = new Set<() => void>();
  private p: YTPlayer | null = null; private wants = 0; private view: TvView | null = null; private id = ''; private tried = new Set<string>();
  private near = 1; private screen: TvScreen | null = null; private glass: HTMLElement | null = null; private raf = 0; private tick = 0; private resync = 0; private retry = 0; private glitch = 0; private gen = 0;
  private fixAudio = false; private sent = -2; private ready = false; private inLounge = false;

  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  getSnap = () => this.snap;
  private set(patch: Partial<TvSnap>): void { const n = { ...this.snap, ...patch }; if ((Object.keys(patch) as (keyof TvSnap)[]).every((k) => n[k] === this.snap[k])) return; this.snap = n; for (const f of this.subs) f(); }

  /** Somebody (the lounge, or the open set) wants the television on, or no longer does. */
  want(on: boolean): void {
    this.wants = Math.max(0, this.wants + (on ? 1 : -1));
    if (on && this.wants === 1) this.boot(); else if (!on && this.wants === 0) this.shutdown();
  }
  /** Where the glass is on the stage this frame, or null when it is out of sight; how near the viewer is sets the volume. */
  place(screen: TvScreen | null, lounge: boolean): void {
    this.screen = screen; this.near = Math.min(1, Math.max(0.12, 1 - ((screen?.dist ?? 9) - 2.5) / 8)); this.volume();
    if (lounge !== this.inLounge) { this.inLounge = lounge; this.want(lounge); }
    if (!this.glass) this.layout();
  }
  /** The open set shows the picture on its own glass instead of the wall. */
  setGlass = (el: HTMLElement | null): void => {
    this.glass = el; cancelAnimationFrame(this.raf);
    const frame = () => { this.layout(); if (this.glass) this.raf = requestAnimationFrame(frame); };
    frame();
  };
  /** Puts the layer where the picture belongs this frame. */
  layout(): void {
    const L = this.layer, w = this.where();
    if (!L || L.dataset.still) return;
    if (!w || this.wants === 0) { L.style.visibility = 'hidden'; return; }
    L.style.visibility = 'visible'; L.style.zIndex = w.front ? '50' : '0'; L.style.transform = quad(w.front ? w.pts : swell(w.pts), 640, 480);
  }
  /** Where to put the layer: `glass` is a rectangle, the wall a four-cornered shape. */
  where(): { pts: [number, number][]; front: boolean } | null {
    if (this.glass) { const r = this.glass.getBoundingClientRect(); return { pts: [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]], front: true }; }
    return this.screen ? { pts: this.screen.pts, front: false } : null;
  }

  private async boot(): Promise<void> {
    const g = ++this.gen;
    this.set({ status: 'loading', live: true, volume: read('tv.volume', 0.7), muted: read('tv.muted', 0) === 1 });
    this.tick = window.setInterval(() => this.clock(), 500); this.resync = window.setInterval(() => { if (this.snap.live) void this.tune(); }, 20_000);
    this.fixAudio = !navigator.userActivation?.hasBeenActive;
    if (this.fixAudio) addEventListener('pointerdown', () => { this.fixAudio = false; this.volume(); }, { once: true });
    await this.tune(g);
  }
  private shutdown(): void {
    this.gen++; clearInterval(this.tick); clearInterval(this.resync); clearTimeout(this.retry); clearTimeout(this.glitch);
    try { if (this.ready) this.p?.destroy(); } catch { /* the player may already be gone */ }
    this.p = null; this.ready = false; this.sent = -2; this.id = ''; this.slot.replaceChildren(); this.set({ ...OFF, volume: this.snap.volume, muted: this.snap.muted });
  }

  /** Asks the server what is on air and brings the player to it. */
  async tune(g = this.gen): Promise<void> {
    let v: TvView;
    try { const r = await fetch('/api/tv'); if (!r.ok) throw new Error(); v = await r.json() as TvView; } catch { if (g === this.gen && !this.p) { this.set({ status: 'error' }); clearTimeout(this.retry); this.retry = window.setTimeout(() => void this.tune(), 10_000); } return; }
    if (g !== this.gen) return;
    this.view = v;
    for (const l of v.ask) if (!this.tried.has(l)) { this.tried.add(l); void this.describe(l); }
    if (!v.enabled || !v.now) { if (this.ready) this.p?.pauseVideo(); this.set({ status: 'empty', count: v.videos.length }); return; }
    this.set({ count: v.videos.length });
    if (this.snap.live) await this.show(v.now.id, v.now.at, g);
  }

  private async show(id: string, at: number, g: number): Promise<void> {
    let api: YTApi;
    try { api = await youtube(); } catch { if (g === this.gen) this.set({ status: 'error' }); return; }
    if (g !== this.gen) return;
    const same = this.id === id;
    if (this.p) {
      if (!this.ready) return;
      const t = this.p.getCurrentTime();
      if (same && Math.abs(t - at) < 5 && this.snap.playing) return;
      this.id = id; this.p.loadVideoById({ videoId: id, startSeconds: at }); this.volume(); this.flash(!same); return;
    }
    this.id = id; this.sent = -2; this.ready = false;
    const inner = document.createElement('div'); this.slot.replaceChildren(inner);
    this.p = new api.Player(inner, {
      host: HOST, videoId: id,
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, start: Math.floor(at), origin: location.origin, enablejsapi: 1 },
      events: {
        onReady: () => { this.ready = true; this.volume(); this.p?.playVideo(); this.set({ status: 'on' }); this.flash(true); if (this.snap.live) void this.tune(); },
        onStateChange: (e) => this.state(e.data),
        onError: () => { const id2 = this.id, at2 = this.ready ? this.p?.getCurrentTime() ?? 0 : 0; setTimeout(() => { if (this.id === id2) void this.over(); }, Math.max(0, 3500 - at2 * 1000)); },
      },
    });
  }

  private state(s: number): void {
    if (s === PLAYING) {
      this.set({ playing: true, status: 'on' });
      const id = this.id, sec = this.ready ? this.p?.getDuration() ?? 0 : 0;
      if (this.snap.live && sec >= 3 && !reported.has(id)) { reported.add(id); void tell({ duration: { id, sec } }).then(() => { if (this.snap.live) void this.tune(); }); }
    } else if (s === PAUSED) this.set({ playing: false });
    else if (s === ENDED) { this.set({ playing: false }); void this.over(); }
  }
  /** The video is over: the broadcast moves everybody on, and a viewer on their own goes to the next one. */
  private async over(): Promise<void> {
    const id = this.id;
    if (this.snap.live) { await tell({ ended: id }); await this.tune(); } else this.step(1);
  }
  private flash(on: boolean): void { if (!on) return; this.set({ glitch: true }); clearTimeout(this.glitch); this.glitch = window.setTimeout(() => this.set({ glitch: false }), 700); }

  private clock(): void {
    const p = this.p; if (!p || !this.ready) return;
    const time = Math.floor(p.getCurrentTime?.() ?? 0), length = Math.floor(p.getDuration?.() ?? 0), index = Math.max(0, this.view?.videos.indexOf(this.id) ?? 0);
    this.set({ time, length, index });
  }
  private volume(): void {
    const p = this.p; if (!p || !this.ready) return;
    const silent = this.snap.muted || this.fixAudio, level = silent ? -1 : Math.round(this.snap.volume * this.near * 100);
    // Every frame asks for the level; the player is told only when it changes.
    if (level === this.sent) return;
    this.sent = level;
    if (silent) p.mute(); else { p.unMute(); p.setVolume(level); }
  }

  // ---- the viewer's own moves ----
  setVolume(v: number): void { save('tv.volume', v); save('tv.muted', 0); this.set({ volume: v, muted: false }); this.volume(); }
  toggleMute(): void { const m = !this.snap.muted; save('tv.muted', m ? 1 : 0); this.set({ muted: m }); this.volume(); }
  toggle(): void { if (!this.p || !this.ready) return; this.set({ live: false }); if (this.snap.playing) this.p.pauseVideo(); else this.p.playVideo(); }
  seek(s: number): void { if (!this.p || !this.ready) return; this.set({ live: false, time: Math.floor(s) }); this.p.seekTo(s, true); }
  /** Goes `d` videos on (or back) from the one on the screen, off the air. */
  step(d: number): void {
    const list = this.view?.videos ?? []; if (!this.p || !this.ready || !list.length) return;
    const i = ((list.indexOf(this.id) + d) % list.length + list.length) % list.length;
    this.set({ live: false }); this.id = list[i]!; this.p.loadVideoById({ videoId: this.id }); this.flash(true);
  }
  /** Back to the broadcast: the same moment as everybody. */
  goLive(): void { this.set({ live: true }); void this.tune(); this.flash(true); }

  private async describe(list: string): Promise<void> {
    try {
      const api = await youtube(), box = document.createElement('div');
      // YouTube wants a player of a fair size; it is kept out of sight, not squeezed.
      box.style.cssText = 'position:fixed;width:240px;height:240px;left:-1000px;top:0;pointer-events:none'; document.body.append(box);
      const inner = document.createElement('div'); box.append(inner);
      let pl: YTPlayer | null = null, poll = 0;
      const done = (ids: string[]) => { clearInterval(poll); clearTimeout(timer); try { pl?.destroy(); } catch { /* gone */ } box.remove(); if (ids.length) void tell({ list: { id: list, ids } }).then(() => this.tune()); };
      const timer = setTimeout(() => done([]), 20_000);
      const look = () => { const ids = pl?.getPlaylist?.(); if (ids?.length) done(ids); };
      pl = new api.Player(inner, { host: HOST, playerVars: { listType: 'playlist', list, controls: 0, enablejsapi: 1, origin: location.origin }, events: { onReady: look, onStateChange: look, onError: () => done([]) } });
      poll = window.setInterval(look, 700);
    } catch { /* the playlist stays unknown; the next viewer tries again */ }
  }
}
const reported = new Set<string>();
const tell = (r: TvReport): Promise<unknown> => post('tv/report', r).catch(() => undefined);

export const tv = new Tv();
export const useTv = (): TvSnap => useSyncExternalStore(tv.subscribe, tv.getSnap, tv.getSnap);
