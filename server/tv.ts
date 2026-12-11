import { TV_MAX_SEC, TV_MIN_SEC, tvAt, tvUnknownLists, tvVideos, type TvNow, type TvReport } from '../src/game/tv';

/**
 * The lounge television is one channel for the whole bar: a tape that never stops, like the music machine.
 * It lives in this process's memory (the server is one process). Browsers report what only they can see: how long a video is, what a playlist holds, when a video ended.
 */
export class TvClock {
  private links: string[] = [];
  private lists: Record<string, string[]> = {};
  private length: Record<string, number> = {};
  private from = 0;
  private since = 0;

  /** The admin changed the links: the tape starts over. Playlists and lengths already learned are kept. */
  set(links: string[], now: number): void { this.links = links; this.from = 0; this.since = now; }

  /** @returns what is on air, and the playlists a browser should describe. */
  view(now: number): { now: TvNow | null; ask: string[]; videos: string[] } {
    const videos = tvVideos(this.links, this.lists), at = tvAt(videos, this.length, this.from, (now - this.since) / 1000);
    if (at) { this.from = at.n; this.since = now - at.at * 1000; }
    return { now: at ? { ...at } : null, ask: tvUnknownLists(this.links, this.lists), videos };
  }

  /** A browser says what it learned. The first word about a length or a playlist stays; an end counts only when the video has really run. */
  report(r: TvReport, now: number): void {
    const known = new Set(this.links.flatMap((l) => (/^https:\/\/youtu\.be\/([\w-]{11})$/.exec(l) ?? [])[1] ?? []));
    for (const ids of Object.values(this.lists)) for (const id of ids) known.add(id);
    if (r.list && /^[\w-]{10,64}$/.test(r.list.id) && !this.lists[r.list.id] && tvUnknownLists(this.links, this.lists).includes(r.list.id)) {
      const ids = r.list.ids.filter((i) => /^[\w-]{11}$/.test(i)).slice(0, 200);
      if (ids.length) this.lists[r.list.id] = ids;
    }
    if (r.duration && known.has(r.duration.id) && this.length[r.duration.id] === undefined && r.duration.sec >= TV_MIN_SEC && r.duration.sec <= TV_MAX_SEC) this.length[r.duration.id] = Math.round(r.duration.sec);
    const cur = this.view(now).now;
    if (r.ended && cur && cur.id === r.ended && cur.at >= TV_MIN_SEC) {
      const videos = tvVideos(this.links, this.lists);
      this.from = (cur.n + 1) % videos.length; this.since = now;
      if (this.length[cur.id] === undefined) this.length[cur.id] = Math.round(cur.at);
    }
  }
}
