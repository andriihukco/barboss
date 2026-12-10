import type { MapOblast, MapPin, PlayerMap } from '../src/models/playerMap';
import { oblastCenter, placeById } from './places';

/** The smallest group the public map shows. A pin for one or two people would point at them. */
export const MIN_PIN = 3;
export type { MapOblast, MapPin, PlayerMap };

/**
 * The counts for the public map, from how many players chose each place.
 * A settlement gets its own pin only from MIN_PIN people. An oblast shows its total only from MIN_PIN people too, and `rest` is the part of it
 * that has no pin of its own (shown as one pin at the oblast, again only from MIN_PIN). Smaller groups count in `total` and nowhere else.
 */
export function buildMap(counts: [placeId: number, n: number][]): PlayerMap {
  const pins: MapPin[] = [], byOblast = new Map<string, { n: number; pinned: number }>();
  let total = 0;
  for (const [id, n] of counts) {
    const p = placeById(id);
    if (!p || n < 1) continue;
    total += n;
    const o = byOblast.get(p.oblast) ?? { n: 0, pinned: 0 };
    o.n += n;
    if (n >= MIN_PIN) { o.pinned += n; pins.push({ id: p.id, name: p.name, oblast: p.oblast, lat: p.lat, lon: p.lon, n }); }
    byOblast.set(p.oblast, o);
  }
  const oblasts: MapOblast[] = [];
  for (const [name, o] of byOblast) {
    const c = oblastCenter(name);
    if (c && o.n >= MIN_PIN) oblasts.push({ name, lat: c.lat, lon: c.lon, n: o.n, rest: o.n - o.pinned >= MIN_PIN ? o.n - o.pinned : 0 });
  }
  return { total, pins: pins.sort((a, b) => b.n - a.n), oblasts: oblasts.sort((a, b) => b.n - a.n) };
}
