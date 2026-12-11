import { NavGrid, type Point } from './logic';
import { createNav } from './layout';
import { THEME } from './theme';
import { FLIGHTS, flightFrom, flightAt, flightLength, flightCut, type Flight } from './flights';
import { Z0, buildPlan, roomExit, type FloorId, type FloorLayout, type FloorPlan, type GridSize } from './floor-layout';
import { DEFAULT_LAYOUTS } from './floor-designs';
import { MAZE_START, MAZE_Y } from './maze';

/** `maze` is Задзеркалля: not on the stairs, reached through a mirror upstairs or in the cellar (see game/maze). */
export type InteriorFloor = 'ground' | 'upper' | 'basement' | 'maze';
/** The floors the stairs join. */
export const FLOORS: InteriorFloor[] = ['ground', 'upper', 'basement'];
/** Every floor a player can be on, the maze included. */
export const ALL_FLOORS: InteriorFloor[] = [...FLOORS, 'maze'];
export const FLOOR_HEIGHT: Record<InteriorFloor, number> = { ground: 0, upper: 3.8, basement: -3.8, maze: MAZE_Y };
/** Where the player stands on arriving on the ground floor: between the two stairs. */
export const STAIR_LANDING: Point = { x: 0, z: -16.2 };
/** Where the player stands on arriving by the stairs: in the corridor on the ground floor, in the stairwell's front on the floors above and below. */
export const landingFor = (floor: InteriorFloor): Point => (floor === 'maze' ? MAZE_START : room && floor === 'upper' ? roomExit(room) : floor === 'ground' ? STAIR_LANDING : { x: 0, z: -11.9 });
export { FLIGHTS, FLIGHT_WIDTH, COIL_HALF, flightFrom, flightAt, flightLength, flightCut, coilAxis, type Flight } from './flights';
/** The flight a player at `p` stands in front of, if any. */
export function stairAt(p: Point, floor: InteriorFloor): Flight | null {
  if (room && floor === 'upper') return null;
  return FLIGHTS.find((f) => f.floor === floor && Math.abs(p.x - f.x) <= (f.coil ? 1.4 : 0.65) && p.z >= f.foot - 0.1 && p.z <= f.foot + (f.coil ? 1.3 : 0.9)) ?? null;
}
/** At the stairs: in front of a flight or, in a room of a player, on the pad just inside the south wall, which is the way out. */
export function nearStairs(p: Point, floor: InteriorFloor): boolean {
  if (room && floor === 'upper') { const at = roomExit(room); return Math.abs(p.x - at.x) <= 1.4 && p.z >= at.z - 0.9 && p.z <= at.z + 0.9; }
  return !!stairAt(p, floor);
}
export interface StairPoint { x: number; y: number; z: number }
/** The point `k` of the way up a flight: 0 at its first step, 1 where the picture fades. */
export const stairPoint = (f: Flight, k: number): StairPoint => { const { x, y, z } = flightAt(f, k * flightLength(f)); return { x, y, z }; };
/** The same way as points close enough together for the hero to follow a coil: from `a` to `b` of the way. */
export function stairWay(f: Flight, a: number, b: number): StairPoint[] {
  const n = f.coil ? Math.max(1, Math.ceil((Math.abs(b - a) * flightLength(f)) / 0.3)) : 1;
  return Array.from({ length: n + 1 }, (_, i) => stairPoint(f, a + ((b - a) * i) / n));
}
/** The way from one floor to the next: `first` is walked, the picture fades, the hero is put at `jump` and walks `then` off the other
 *  floor's flight to its landing. Null when no stairs join the two (upstairs and the cellar are joined only through the ground floor). */
export function stairTrip(from: InteriorFloor, to: InteriorFloor): { first: StairPoint[]; jump: StairPoint; then: StairPoint[]; onto: 'rail' | 'floor' } | null {
  const out = flightFrom(from, to), back = flightFrom(to, from);
  if (!out || !back) return null;
  const land = landingFor(to), end = { x: land.x, y: FLOOR_HEIGHT[to], z: land.z };
  // The way off the flight has the same height as the way onto the other: no drop, no climb, no black screen between.
  // Onto a coil (back to the ground floor) the hero keeps walking its far end; onto the upper floor or the cellar they stand on the floor in front of the flight.
  return { first: stairWay(out, 0, flightCut(out) / flightLength(out)), jump: back.coil ? stairPoint(back, 1) : end, then: back.coil ? [...stairWay(back, 1, 0), end] : [end], onto: back.coil ? 'rail' : 'floor' };
}
/** The floor a hero at `p` walks to by pushing towards (dx, dz): only from right in front of a flight and mostly northwards, so walking
 *  along the corridor past the stairs does not take them. */
export function stairEntry(p: Point, floor: InteriorFloor, dx: number, dz: number): InteriorFloor | null {
  const f = stairAt(p, floor), n = Math.hypot(dx, dz);
  return f && n && dz <= -0.35 * n && Math.abs(p.x - f.x) <= (f.coil ? 1.35 : 0.5) && p.z <= f.foot + (f.coil ? 0.95 : 0.55) ? f.to : null;
}
export type { FloorPlan, InteriorDoor, InteriorProp, InteriorRoom, InteriorWall } from './floor-layout';

/** Set while the upper floor shows a room of a player instead: its grid, which is smaller and has no stairwell. */
let room: GridSize | null = null;
export const roomGridNow = (): GridSize | null => room;
let layouts: Record<FloorId, FloorLayout> = DEFAULT_LAYOUTS;
let plans: Record<FloorId, FloorPlan> = { upper: buildPlan('upper', layouts.upper), basement: buildPlan('basement', layouts.basement) };

/** Puts the floors the admin drew in place of the built-in ones (or the built-in ones back). Walls, doors, furniture and the walking grid follow. */
export function setFloorLayouts(next: Record<FloorId, FloorLayout>, grid: GridSize | null = null): void {
  layouts = next; room = grid;
  plans = { upper: grid ? buildPlan('upper', next.upper, grid, false) : buildPlan('upper', next.upper), basement: buildPlan('basement', next.basement) };
  treeCache.clear(); mirrorCache.clear();
}
export const floorLayout = (floor: FloorId): FloorLayout => layouts[floor];
export function floorPlan(floor: Exclude<InteriorFloor, 'ground' | 'maze'>): FloorPlan { return plans[floor]; }

/** Where the Christmas trees stand upstairs and in the cellar: a free corner of the lounge and the guest room. */
const treeCache = new Map<FloorPlan['floor'], { spots: Point[]; nav: NavGrid }>();
function trees(floor: FloorPlan['floor']): { spots: Point[]; nav: NavGrid } {
  let hit = treeCache.get(floor);
  if (hit) return hit;
  const plan = plans[floor], spots: Point[] = [];
  for (const [col, row] of [[5, 3], [1, 4]]) {
    const cell = plan.rooms.find((r) => r.col === col && r.row === row)!;
    const corner = ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).map(([a, b]) => ({ x: cell.x + a * 1.0, z: cell.z + b * 1.0 })).find((c) =>
      !plan.obstacles.some((o) => Math.abs(o.x - c.x) < o.w / 2 + 0.55 && Math.abs(o.z - c.z) < o.d / 2 + 0.55) && !plan.doors.some((d) => Math.hypot((d.axis === 'x' ? d.center : d.at) - c.x, (d.axis === 'x' ? d.at : d.center) - c.z) < 1.3));
    if (corner) spots.push(corner);
  }
  hit = { spots, nav: new NavGrid(-12, 12, -14.5, 5.2, [...plan.obstacles, ...spots.map((c) => ({ x: c.x, z: c.z, w: 0.7, d: 0.7 }))]) };
  treeCache.set(floor, hit);
  return hit;
}
export const christmasTreesOn = (floor: FloorPlan['floor']): Point[] => (THEME.christmas && !(room && floor === 'upper') ? trees(floor).spots : []);
/** The maze's walking grid: rebuilt round the hero as they walk (scene/Engine), and read by everybody's figures there. */
let mazeNav = new NavGrid(-1, 1, -1, 1, []);
export const setMazeNav = (n: NavGrid): void => { mazeNav = n; };
export function navForFloor(floor: InteriorFloor, stage = 0): NavGrid { return floor === 'maze' ? mazeNav : floor === 'ground' ? createNav(stage) : THEME.christmas && !(room && floor === 'upper') ? trees(floor).nav : plans[floor].nav; }
/** The mirror into Задзеркалля upstairs and in the cellar: its back to a wall, a few steps from the stairs, out of the way to them,
 *  with room in front to stand. `yaw` is the way its glass faces. */
const mirrorCache = new Map<string, Point & { yaw: number }>();
export function mirrorAt(floor: 'upper' | 'basement'): Point & { yaw: number } {
  const k = `${floor}/${room ? 'room' : 'bar'}`, hit = mirrorCache.get(k);
  if (hit) return hit;
  const nav = navForFloor(floor), land = landingFor(floor), sides: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  let found: (Point & { yaw: number }) | null = null;
  // In the cellar it hangs on the stairwell's own wall, beside its door: the first thing seen on the way out of the stairs.
  if (floor === 'basement' && !room) for (const x of [-1.8, 1.8, -2.1, 2.1]) {
    const z = Z0 + 0.25, stand = { x, z: z + 1.1 };
    if (nav.isFree(x, z) && nav.isFree(x - 0.45, z) && nav.isFree(x + 0.45, z) && nav.isFree(stand.x, stand.z) && nav.path(land, stand).length > 0) { found = { x, z, yaw: 0 }; break; }
  }
  for (let r = 3; r <= 10 && !found; r += 0.5) for (let a = 0; a < 48 && !found; a++) {
    const x = Math.round((land.x + Math.cos((a / 48) * Math.PI * 2) * r) * 4) / 4, z = Math.round((land.z + Math.sin((a / 48) * Math.PI * 2) * r) * 4) / 4;
    if (!nav.isFree(x, z) || nearStairs({ x, z }, floor)) continue;
    for (const [dx, dz] of sides) {
      // A wall right behind the whole glass (never a doorway), the glass's width free on both sides, and a free spot to stand in front that the stairs lead to.
      const back = (k: number) => !nav.isFree(x - dx * 0.35 + dz * k, z - dz * 0.35 - dx * k), behind = back(0) && back(0.65) && back(-0.65), wide = nav.isFree(x + dz * 0.6, z - dx * 0.6) && nav.isFree(x - dz * 0.6, z + dx * 0.6);
      const stand = { x: x + dx * 1.1, z: z + dz * 1.1 };
      if (behind && wide && nav.isFree(stand.x, stand.z) && nav.isFree(x + dx * 0.6, z + dz * 0.6) && nav.path(land, stand).length > 0) { found = { x, z, yaw: Math.atan2(dx, dz) }; break; }
    }
  }
  const at = found ?? { ...land, yaw: 0 };
  mirrorCache.set(k, at);
  return at;
}
