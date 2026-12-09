/**
 * «Пиво скінчилось»: the beer pump breaks, no beer is poured, and up to four players bring three parts from the cellar
 * to the goods lift before the time is out. The server keeps one per hall of the main bar (server/halls.ts); these are
 * its rules and the shapes both sides speak.
 */
import { ADMIN_GRID, CELL, cellAt } from './floor-layout';
import { MENU } from './content';
import type { Point } from './logic';

export const PUMP = {
  /** After a hall opens, and after a repair. */
  first: 5 * 60_000, again: 30 * 60_000,
  /** The barman mends it himself after this, so beer is never gone for good. */
  self: 15 * 60_000,
  run: 3 * 60_000,
  parts: 3, team: 4,
  /** Metres from the middle of a part's cell, or from the lift. A part lies within its 3 m cell and a player stands beside it. */
  reach: 3,
};
/** The goods lift: at the cellar's south wall, the far side from the stairs. */
export const LIFT: Point = { x: 0, z: ADMIN_GRID.z0 + ADMIN_GRID.rows * CELL - 0.5 };
/** Where the player stands to use the lift: a step in front of its doors. */
export const LIFT_STAND: Point = { x: LIFT.x, z: LIFT.z - 0.95 };
/** Cells a part may lie in: not by the stairs (the first row) and not the lift's own. */
const CELLS: [number, number][] = Array.from({ length: ADMIN_GRID.cols * ADMIN_GRID.rows }, (_, i): [number, number] => [i % ADMIN_GRID.cols, Math.floor(i / ADMIN_GRID.cols)])
  .filter(([col, row]) => row > 0 && !(col === 3 && row === ADMIN_GRID.rows - 1));

export interface PumpPart { col: number; row: number; by: string | null; loaded: boolean }
export interface Pump {
  broken: boolean;
  /** When it broke; when it next breaks; when the run in progress ends (0: nobody has taken the order). */
  since: number; next: number; until: number;
  team: string[];
  /** Who has picked a part up in this run: they are the ones paid. */
  workers: string[];
  parts: PumpPart[];
}
export type PumpEnd = 'fixed' | 'self' | 'failed';
export type PumpPartState = 'free' | 'mine' | 'held' | 'loaded';
/** What one player is told. `left` is the seconds of the run, 0 while nobody has taken the order. */
export interface PumpView { broken: boolean; left: number; team: number; joined: boolean; parts: { col: number; row: number; state: PumpPartState }[]; end?: PumpEnd; names?: string[] }
/** From a browser: take the order, pick up a part by its number, or send what is carried up by the lift. */
export type PumpMove = { do: 'take' } | { do: 'pick'; part: number } | { do: 'load' };
type Spot = { x: number; z: number; floor: string };

export const isBeer = (drink: unknown): boolean => MENU.some((c) => c.id === drink && c.kind === 'beer');
export const partSpot = (p: { col: number; row: number }): Point => cellAt(p.col, p.row);
const near = (at: Spot, to: Point) => at.floor === 'basement' && Math.hypot(at.x - to.x, at.z - to.z) <= PUMP.reach;

function scatter(rnd: () => number): PumpPart[] {
  const left = [...CELLS];
  return Array.from({ length: PUMP.parts }, () => { const [[col, row]] = left.splice(Math.floor(rnd() * left.length), 1); return { col, row, by: null, loaded: false }; });
}
export const openPump = (now: number, first = PUMP.first): Pump => ({ broken: false, since: 0, next: now + first, until: 0, team: [], workers: [], parts: [] });
function mended(p: Pump, now: number): void { Object.assign(p, openPump(now, PUMP.again)); }

/** Time passes. Answers with what happened, if anything did. */
export function tickPump(p: Pump, now: number, rnd: () => number = Math.random): 'broke' | 'failed' | 'self' | null {
  if (!p.broken) {
    if (now < p.next) return null;
    Object.assign(p, { broken: true, since: now, until: 0, team: [], workers: [], parts: scatter(rnd) });
    return 'broke';
  }
  // A run in progress is finished first, even past the barman's own time.
  if (p.until) {
    if (now < p.until) return null;
    Object.assign(p, { until: 0, team: [], workers: [], parts: scatter(rnd) });
    return 'failed';
  }
  if (now - p.since < PUMP.self) return null;
  mended(p, now);
  return 'self';
}
/** Takes the order. The first to take it starts the clock for all. */
export function takePump(p: Pump, id: string, now: number): boolean {
  if (!p.broken || p.team.includes(id) || p.team.length >= PUMP.team) return false;
  p.team.push(id);
  p.until ||= now + PUMP.run;
  return true;
}
export function pickPart(p: Pump, id: string, i: number, at: Spot, now: number): boolean {
  const part = p.parts[i];
  if (!part || now >= p.until || !p.team.includes(id) || part.by || part.loaded || !near(at, partSpot(part))) return false;
  part.by = id;
  if (!p.workers.includes(id)) p.workers.push(id);
  return true;
}
/** Sends everything carried up. When the last part goes, the pump works again and the answer says whom to pay. */
export function loadLift(p: Pump, id: string, at: Spot, now: number): { loaded: boolean; paid?: string[] } {
  const carried = p.parts.filter((part) => part.by === id);
  if (!carried.length || now >= p.until || !near(at, LIFT)) return { loaded: false };
  for (const part of carried) { part.by = null; part.loaded = true; }
  if (!p.parts.every((part) => part.loaded)) return { loaded: true };
  const paid = [...p.workers];
  mended(p, now);
  return { loaded: true, paid };
}
/** A player is gone: what they carried goes back to its place. With nobody left the run is over. */
export function dropPlayer(p: Pump, id: string): boolean {
  if (!p.team.includes(id)) return false;
  p.team = p.team.filter((x) => x !== id);
  p.workers = p.workers.filter((x) => x !== id);
  for (const part of p.parts) if (part.by === id) part.by = null;
  if (!p.team.length) { p.until = 0; for (const part of p.parts) part.loaded = false; }
  return true;
}
export function pumpView(p: Pump, id: string, now: number): PumpView {
  return {
    broken: p.broken, left: p.until ? Math.max(0, Math.ceil((p.until - now) / 1000)) : 0, team: p.team.length, joined: p.team.includes(id),
    parts: p.parts.map(({ col, row, by, loaded }) => ({ col, row, state: loaded ? 'loaded' : by === id ? 'mine' : by ? 'held' : 'free' })),
  };
}
