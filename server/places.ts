import { readFileSync } from 'node:fs';

/** Every Ukrainian settlement with a Ukrainian name (server/data/places.json, built by scripts/build-places.mjs from GeoNames, CC-BY 4.0). Kept in memory. Read from the working directory like the migrations (the server is one bundle, so a path next to this file would not exist). */
export interface Place { id: number; name: string; oblast: string; raion: string; lat: number; lon: number; pop: number; kind: 0 | 1 | 2 }
type Row = [id: number, name: string, oblast: number, raion: number, lat: number, lon: number, pop: number, kind: 0 | 1 | 2];
const file = JSON.parse(readFileSync('server/data/places.json', 'utf8')) as { oblasts: string[]; raions: string[]; places: Row[] };

/** Lower case, one kind of apostrophe, no accents: "Кам’янець" and "кам'янець" are the same word. */
export const fold = (s: string): string => s.toLowerCase().replace(/[’ʼ`´‘]/g, "'").replace(/[-–—]/g, ' ').replace(/\s+/g, ' ').trim();
const make = (r: Row): Place => ({ id: r[0], name: r[1], oblast: file.oblasts[r[2]], raion: file.raions[r[3]], lat: r[4], lon: r[5], pop: r[6], kind: r[7] });
const byId = new Map<number, Row>(file.places.map((r) => [r[0], r]));
const keys = file.places.map((r) => fold(r[1]));
const oblastKeys = file.oblasts.map(fold);

export const placeById = (id: number): Place | null => { const r = byId.get(id); return r ? make(r) : null; };
/** The biggest settlement with this exact name (to turn a guessed city into an id). */
export const placeIdOf = (name: string): number | null => { const k = fold(name); let best: Row | null = null; file.places.forEach((r, i) => { if (keys[i] === k && (!best || r[6] > best[6])) best = r; }); return (best as Row | null)?.[0] ?? null; };

/**
 * Up to `limit` settlements for what the player has typed: names that start with it first (the biggest first), then names with a word that starts with it.
 * A second part after a comma narrows by oblast ("Яцьки, Київ" finds the village in Київська обл.).
 */
export function searchPlaces(query: string, limit = 8): Place[] {
  const [namePart, areaPart = ''] = query.slice(0, 60).split(','), q = fold(namePart), area = fold(areaPart);
  if (q.length < 1) return [];
  const starts: Row[] = [], inside: Row[] = [];
  for (let i = 0; i < file.places.length; i++) {
    const r = file.places[i];
    if (area && !oblastKeys[r[2]].includes(area)) continue;
    const k = keys[i];
    if (k.startsWith(q)) starts.push(r); else if (q.length > 1 && k.includes(` ${q}`)) inside.push(r);
  }
  // The file is sorted by population, so the first matches are the biggest. An exact name comes first of all.
  const exact = starts.filter((r) => fold(r[1]) === q);
  return [...exact, ...starts.filter((r) => !exact.includes(r)), ...inside].slice(0, limit).map(make);
}

/** Where an oblast sits on the map: the settlements of it, the bigger ones counting more. */
const centers = file.oblasts.map((name, o) => {
  let w = 0, la = 0, lo = 0;
  for (const r of file.places) if (r[2] === o) { const k = Math.sqrt(r[6] + 100); w += k; la += r[4] * k; lo += r[5] * k; }
  return { name, lat: w ? la / w : 0, lon: w ? lo / w : 0 };
});
export const oblastCenter = (name: string): { lat: number; lon: number } | null => centers.find((c) => c.name === name) ?? null;
