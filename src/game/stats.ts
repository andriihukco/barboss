import { COCKTAILS, MEDICINE, SHOP } from './content';

/** What one life in the bar looked like; shown when it ends. Kept on this device only. */
export interface Run { since: number; earned: number; topped: number; bought: Record<string, [count: number, sum: number]>; songs: Record<number, number>; cigs: number; games: Record<string, number>; metres: number }
const KEY = 'barboss-run';
const fresh = (): Run => ({ since: Date.now(), earned: 0, topped: 0, bought: {}, songs: {}, cigs: 0, games: {}, metres: 0 });
let run: Run = (() => { try { const r = JSON.parse(localStorage.getItem(KEY) ?? '') as Run; if (r && typeof r.since === 'number' && r.bought && r.songs && r.games) return r; } catch { /* first life */ } return fresh(); })();
let saved = 0;
const save = (force = false) => { const now = Date.now(); if (!force && now - saved < 2000) return; saved = now; try { localStorage.setItem(KEY, JSON.stringify(run)); } catch { /* private mode */ } };

export const priceOf = (id: string) => COCKTAILS.find((c) => c.id === id)?.price ?? SHOP.find((s) => s.id === id)?.price ?? MEDICINE.find((m) => m.id === id)?.price ?? 0;
export const track = {
  buy(id: string) { const b = (run.bought[id] ??= [0, 0]); b[0]++; b[1] += priceOf(id); save(true); },
  earn(n: number) { run.earned += n; save(true); },
  top(n: number) { run.topped += n; save(true); },
  song(n: number) { run.songs[n] = (run.songs[n] ?? 0) + 1; save(true); },
  cig() { run.cigs++; save(true); },
  game(kind: string) { run.games[kind] = (run.games[kind] ?? 0) + 1; save(true); },
  walk(m: number) { run.metres += m; save(); },
  get: (): Run => run,
  reset() { run = fresh(); save(true); },
};

export interface Summary { minutes: number; spent: number; groups: { drinks: [string, number, number][]; shop: [string, number, number][]; medicine: [string, number, number][] }; cocktails: number; songs: [number, number][]; songsTotal: number }
/** Totals for the screen after the game. */
export function summarize(r: Run, now = Date.now()): Summary {
  const rows = <T extends { id: string; name: string }>(list: T[]): [string, number, number][] => list.flatMap((x) => (r.bought[x.id] ? [[x.name, r.bought[x.id][0], r.bought[x.id][1]] as [string, number, number]] : [])).sort((a, b) => b[1] - a[1]);
  const drinks = rows(COCKTAILS), shop = rows(SHOP), medicine = rows(MEDICINE), sum = (l: [string, number, number][]) => l.reduce((s, x) => s + x[2], 0), count = (l: [string, number, number][]) => l.reduce((s, x) => s + x[1], 0);
  const songs = Object.entries(r.songs).map(([n, c]) => [Number(n), c] as [number, number]).sort((a, b) => b[1] - a[1]);
  return { minutes: Math.max(1, Math.round((now - r.since) / 60000)), spent: sum(drinks) + sum(shop) + sum(medicine), groups: { drinks, shop, medicine }, cocktails: count(drinks), songs, songsTotal: songs.reduce((s, x) => s + x[1], 0) };
}
