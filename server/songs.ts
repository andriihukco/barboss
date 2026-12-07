import { CAROLS, carolLength } from '../src/game/carols';
import { ALL_MUSIC } from '../src/game/music';
import { ASK_SECONDS, GAP_SECONDS, PREVIEW_SECONDS, TURN_SECONDS, type JukeboxState, type LineState, type NowPlaying } from '../src/game/queue';

/** A song somebody paid for. */
export interface Song { id: number; uid: string; by: string; hit: number; title: string; artist: string; apple: number; carol?: string; /** A song of the bar's own library: its file and length. */ url?: string; sec?: number }
/** A track of the bar's library that the machine may play when nobody has paid. */
export interface LibTrack { id: string; title: string; artist: string; url: string; duration: number }
export interface Playing { track: Omit<NowPlaying, 'ago'>; start: number; end: number; uid?: string }

/** The hall's playlist: paid songs first, fairly shared out; when nobody has paid, a random track of our own library. Time is passed in, so tests need no clock. */
export class Playlist {
  queue: Song[] = [];
  now: Playing | null = null;
  /** While it is Christmas the bar's own music is carols. */
  xmas: () => boolean = () => false;
  /** The bar's own uploaded songs, played in turn with the built-in ones. */
  library: () => LibTrack[] = () => [];
  /** The admin's bar playlist: 'list' plays these tracks in order, 'loop' repeats the first; 'all' (or none left) falls back to the shuffle. */
  bar: () => { mode: 'all' | 'list' | 'loop'; tracks: LibTrack[]; playing?: boolean; volume?: number } = () => ({ mode: 'all', tracks: [] });
  /** Where the bar playlist is, and a count that makes each play a new key (so a repeated song starts again in every browser). */
  private step = -1; private plays = 0;
  /** The bar's radio: when set, the filler is not chosen here but follows this shared clock, so every hall hears the same song at the same second, and an empty hall loses nothing. */
  radio: (() => Playing | null) | null = null;
  constructor(private random: () => number = Math.random) {}

  private follow(): boolean {
    const r = this.radio!(), was = this.now?.track.key;
    this.now = r ? { ...r, uid: undefined } : null;
    return was !== r?.track.key;
  }
  /** Waiting and playing songs of one player. */
  count(uid: string): number { return this.queue.filter((s) => s.uid === uid).length + (this.now?.uid === uid ? 1 : 0); }
  /** A player's second song (the one playing counts as the first) waits behind everybody's first, the third behind every second, and so on. */
  private order(): void {
    const seen = new Map<string, number>(this.now?.uid ? [[this.now.uid, 1]] : []), rank = new Map<Song, number>();
    for (const s of this.queue) { const r = seen.get(s.uid) ?? 0; seen.set(s.uid, r + 1); rank.set(s, r); }
    this.queue = this.queue.map((s, i) => ({ s, i })).sort((a, b) => rank.get(a.s)! - rank.get(b.s)! || a.i - b.i).map(({ s }) => s);
  }
  /** The admin changed the bar playlist: the filler stops and the new choice starts from its top. Paid songs are not touched. */
  restart(at: number): boolean {
    this.step = -1;
    if (this.now?.uid) return false;
    const had = this.now !== null;
    this.now = null; return this.tick(at) || had;
  }
  /** The admin skips the bar's own song for everybody; a paid song is never skipped. @returns true when something else plays now. */
  skip(at: number): boolean {
    if (!this.now || this.now.uid) return false;
    this.now = null; this.tick(at); return true;
  }
  add(song: Song, at: number): void {
    this.queue.push(song); this.order();
    // Money beats the filler: a random track gives way at once.
    if (this.now && !this.now.uid) this.now = null;
    this.tick(at);
  }
  /** Starts the next song when the last one is over. @returns true when what plays has changed. */
  tick(at: number): boolean {
    // Between paid songs the hall follows the radio at every tick, so a skip or a new choice reaches it at once.
    if (this.radio && !this.now?.uid && !this.queue.length) return this.follow();
    if (this.now && at < this.now.end) return false;
    const song = this.queue.shift();
    if (song) { const sec = song.url && song.sec ? song.sec : PREVIEW_SECONDS; this.now = { uid: song.uid, start: at, end: at + (sec + GAP_SECONDS) * 1000, track: { src: 'paid', key: `paid-${song.id}`, title: song.title, artist: song.artist, apple: song.apple, ...(song.carol ? { carol: song.carol } : {}), ...(song.url ? { url: song.url } : {}), by: song.by, sec } }; return true; }
    if (this.radio) return this.follow();
    const last = this.now?.track.key, bar = this.bar();
    // The admin switched the bar's own music off: silence until somebody pays.
    if (bar.playing === false) { const was = this.now !== null; this.now = null; return was; }
    // The admin's choice wins over the shuffle and over the Christmas carols.
    if (bar.mode !== 'all' && bar.tracks.length) {
      this.step = bar.mode === 'loop' ? 0 : (this.step + 1) % bar.tracks.length;
      const t = bar.tracks[this.step] ?? bar.tracks[0];
      this.now = { start: at, end: at + (t.duration + GAP_SECONDS) * 1000, track: { src: 'own', key: `${t.id}~${++this.plays}`, title: t.title, artist: t.artist, url: t.url, sec: t.duration } };
      return true;
    }
    if (this.xmas()) {
      const c = CAROLS.filter((x) => x.id !== last)[Math.floor(this.random() * (CAROLS.length - 1))] ?? CAROLS[0], sec = Math.max(30, Math.round(carolLength(c) * 2));
      this.now = { start: at, end: at + (sec + GAP_SECONDS) * 1000, track: { src: 'own', key: c.id, title: c.title, artist: c.artist, carol: c.id, sec } };
      return true;
    }
    const pool: { id: string; title: string; artist: string; url: string; duration: number }[] = [...ALL_MUSIC, ...this.library()].filter((t) => t.id !== last);
    if (!pool.length) { this.now = null; return false; }
    const t = pool[Math.floor(this.random() * pool.length)];
    this.now = { start: at, end: at + (t.duration + GAP_SECONDS) * 1000, track: { src: 'own', key: t.id, title: t.title, artist: t.artist, url: t.url, sec: t.duration } };
    return true;
  }
  view(at: number, uid: string): JukeboxState {
    const bar = this.bar();
    return { t: 'j', vol: (bar.volume ?? 100) / 100, barOn: bar.playing !== false, now: this.now ? { ...this.now.track, ago: Math.max(0, (at - this.now.start) / 1000) } : null, queue: this.queue.map((s) => ({ id: s.id, title: s.title, artist: s.artist, by: s.by, mine: s.uid === uid })), mine: this.count(uid) };
  }
}

interface Place { id: string; nick: string; /** The one song this player locked in, as "title — artist". */ song: string }
/** The karaoke line: one singer at a time, three minutes each; then the next in line is asked, and has a few seconds to say yes. */
export class SingLine {
  line: Place[] = [];
  singer: (Place & { until: number }) | null = null;
  asking: (Place & { until: number }) | null = null;

  has(id: string): boolean { return this.singer?.id === id || this.asking?.id === id || this.line.some((p) => p.id === id); }
  /** @returns false when this player is already in it. */
  join(id: string, nick: string, at: number, song = ''): boolean {
    if (this.has(id)) return false;
    // An empty stage with nobody waiting: the one who steps up takes the microphone at once, with no question.
    if (!this.singer && !this.asking && !this.line.length) this.singer = { id, nick, song, until: at + TURN_SECONDS * 1000 };
    else { this.line.push({ id, nick, song }); this.advance(at); }
    return true;
  }
  /** Leaves wherever they stand: the line, the question, or the microphone. */
  leave(id: string, at: number): void {
    this.line = this.line.filter((p) => p.id !== id);
    if (this.singer?.id === id) this.singer = null;
    if (this.asking?.id === id) this.asking = null;
    this.advance(at);
  }
  confirm(id: string, at: number): boolean {
    if (this.asking?.id !== id) return false;
    this.singer = { id: this.asking.id, nick: this.asking.nick, song: this.asking.song, until: at + TURN_SECONDS * 1000 }; this.asking = null;
    return true;
  }
  /** Time passes: a turn ends, or a question goes unanswered (that player loses their place). @returns true when something changed. */
  tick(at: number): boolean {
    let moved = false;
    if (this.singer && at >= this.singer.until) { this.singer = null; moved = true; }
    if (this.asking && at >= this.asking.until) { this.asking = null; moved = true; }
    return this.advance(at) || moved;
  }
  /** Asks the next in line when the microphone is free. */
  private advance(at: number): boolean {
    if (this.singer || this.asking || !this.line.length) return false;
    const next = this.line.shift()!;
    this.asking = { ...next, until: at + ASK_SECONDS * 1000 }; return true;
  }
  view(at: number, id: string): LineState {
    const turn = (p: (Place & { until: number }) | null) => (p ? { id: p.id, nick: p.nick, song: p.song, left: Math.max(0, Math.ceil((p.until - at) / 1000)) } : null);
    const place = this.line.findIndex((p) => p.id === id);
    return { t: 'q', singer: turn(this.singer), asking: turn(this.asking), line: this.line.slice(0, 12), you: this.singer?.id === id ? 'singing' : this.asking?.id === id ? 'asking' : place >= 0 ? 'line' : 'none', place: place + 1 };
  }
}
