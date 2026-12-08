import { NavGrid, type Point } from './logic';
import { createNav } from './layout';
import { THEME } from './theme';
import { STAIR_CENTER, Z0, buildPlan, roomExit, type FloorId, type FloorLayout, type FloorPlan, type GridSize } from './floor-layout';
import { DEFAULT_LAYOUTS } from './floor-designs';
import { MAZE_START, MAZE_Y } from './maze';

/** `maze` is Задзеркалля: not on the stairs, reached through a mirror upstairs or in the cellar (see game/maze). */
export type InteriorFloor = 'ground' | 'upper' | 'basement' | 'maze';
/** The floors the stairs join. */
export const FLOORS: InteriorFloor[] = ['ground', 'upper', 'basement'];
/** Every floor a player can be on, the maze included. */
export const ALL_FLOORS: InteriorFloor[] = [...FLOORS, 'maze'];
export const FLOOR_HEIGHT: Record<InteriorFloor, number> = { ground: 0, upper: 3.8, basement: -3.8, maze: MAZE_Y };
/** Where the player stands when they arrive by the stairs, on every floor. */
export const STAIR_LANDING: Point = { x: 0, z: -12.1 };
/** Where the player stands on arriving by the stairs: in the corridor on the ground floor, in the stairwell's front on the floors above and below. */
export const landingFor = (floor: InteriorFloor): Point => (floor === 'maze' ? MAZE_START : room && floor === 'upper' ? roomExit(room) : floor === 'ground' ? STAIR_LANDING : { x: 0, z: -11.9 });
/** The area in front of the stairs: near it the player is offered "up" and "down". On the ground floor the stairs stand in the service corridor behind the rooms. */
export function nearStairs(p: Point, floor: InteriorFloor): boolean {
  if (floor === 'maze') return false;
  // In a room of a player the way out is a pad just inside the south wall.
  if (room && floor === 'upper') { const at = roomExit(room); return Math.abs(p.x - at.x) <= 1.4 && p.z >= at.z - 0.9 && p.z <= at.z + 0.9; }
  return Math.abs(p.x) <= 1.4 && (floor === 'ground' ? p.z <= -11.0 && p.z >= -14.7 : p.z <= -10.9 && p.z >= -14.4);
}
/** The spiral stairs: one full turn a floor, round a column, on this radius. Every floor's top step is due south, towards the landing. */
export const STAIR_RADIUS = 0.465;
/** The angle round the column at height `y`: it grows going up, and is the same (due south, +z) at every floor. */
export const stairAngle = (y: number): number => Math.PI / 2 + (y / FLOOR_HEIGHT.upper) * Math.PI * 2;
export interface StairPoint { x: number; y: number; z: number }
/** Where the stairs are entered on a floor: just south of their foot, in the corridor downstairs and in the gap of the rail upstairs. */
export const stairFront = (floor: InteriorFloor, y: number): StairPoint => (floor === 'ground' ? { x: STAIR_CENTER.x, y, z: -12.45 } : { x: STAIR_CENTER.x, y, z: -12.4 });
/** The lowest and highest heights the stairs reach. */
export const STAIR_BOTTOM = FLOOR_HEIGHT.basement, STAIR_TOP = FLOOR_HEIGHT.upper;
/** The spot on the spiral at height `y`. */
export function stairSpot(y: number): StairPoint {
  const a = stairAngle(y);
  return { x: STAIR_CENTER.x + Math.cos(a) * STAIR_RADIUS, y, z: STAIR_CENTER.z + Math.sin(a) * STAIR_RADIUS };
}
/** Metres climbed for every metre walked along the spiral. */
export const STAIR_RISE = FLOOR_HEIGHT.upper / Math.hypot(2 * Math.PI * STAIR_RADIUS, FLOOR_HEIGHT.upper);
/** The way a hero on the spiral at height `y` faces, going up (`dir` 1) or down (-1). */
export function stairYaw(y: number, dir: 1 | -1): number { const a = stairAngle(y); return Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir); }
/** The floor whose level is at height `y`, if there is one. */
export const floorAtLevel = (y: number): InteriorFloor | null => FLOORS.find((f) => Math.abs(FLOOR_HEIGHT[f] - y) < 1e-3) ?? null;
/** The next floor level from height `y`, going up or down; null past the top or the bottom. */
export function nextLevel(y: number, dir: 1 | -1): number | null {
  const levels = FLOORS.map((f) => FLOOR_HEIGHT[f]).sort((a, b) => a - b);
  return (dir > 0 ? levels.find((l) => l > y + 1e-3) : levels.reverse().find((l) => l < y - 1e-3)) ?? null;
}
/** Off the spiral at a floor's level: the step onto the floor and, upstairs and down, on to the landing. */
export function stairExit(to: InteriorFloor): StairPoint[] {
  const y = FLOOR_HEIGHT[to], way = [stairFront(to, y)];
  if (to !== 'ground') { const land = landingFor(to); way.push({ x: land.x, y, z: land.z }); }
  return way;
}
/** The way from height `y0` on the spiral to another floor: round the column step by step, and off to the landing. */
export function stairWayFrom(y0: number, to: InteriorFloor): StairPoint[] {
  const y1 = FLOOR_HEIGHT[to], n = Math.max(1, Math.round((Math.abs(y1 - y0) / FLOOR_HEIGHT.upper) * 24)), way: StairPoint[] = [];
  for (let i = 0; i <= n; i++) way.push(stairSpot(y0 + ((y1 - y0) * i) / n));
  return [...way, ...stairExit(to)];
}
/** The way along the stairs from one floor to another, points with heights: onto the foot, round the column step by step, and off to the landing. */
export function stairWay(from: InteriorFloor, to: InteriorFloor): StairPoint[] {
  return [stairFront(from, FLOOR_HEIGHT[from]), ...stairWayFrom(FLOOR_HEIGHT[from], to)];
}
/** Between the ground floor and the cellar the stairs pass under a closed floor: nobody sees that part. The hero walks to the edge of it,
 *  the picture fades out, and they go on from the other side: on the cellar's flight at this height, or at the ground floor's foot. */
export const FADE_Y = -1.5;
/** The way to `to` from height `y0` on the stairs (or from a floor's level, `start` the step onto the foot), cut where it passes under the
 *  ground floor: `first` is walked, then the picture fades and the hero is put at `jump` to walk `then`. No cut: `jump` is null. */
export function stairLegs(y0: number, to: InteriorFloor, start: StairPoint[] = []): { first: StairPoint[]; jump: StairPoint | null; then: StairPoint[] } {
  const y1 = FLOOR_HEIGHT[to];
  if (y0 > FADE_Y + 1e-6 && to === 'basement') {
    // Down: round the spiral to the ground floor's foot, then on from mid-flight in the cellar.
    const first = y0 > 1e-6 ? [...start, ...stairWayFrom(y0, 'ground').slice(0, -1)] : [...start, stairSpot(Math.min(y0, 0))];
    return { first, jump: stairSpot(FADE_Y), then: stairWayFrom(FADE_Y, 'basement') };
  }
  if (y0 < -1e-6 && y1 > -1e-6) {
    // Up from the cellar: to the fade, then from the ground floor's foot on to the floor asked for.
    const first = [...start]; if (y0 < FADE_Y) first.push(...stairWayFrom(y0, 'ground').filter((p) => p.y <= FADE_Y + 1e-6));
    const foot = stairSpot(0);
    return { first, jump: foot, then: to === 'ground' ? stairExit('ground') : stairWayFrom(0, to).slice(1) };
  }
  return { first: [...start, ...stairWayFrom(y0, to)], jump: null, then: [] };
}
/** Whether a hero at `p` on `floor`, pushing towards (dx, dz), is walking onto the stairs; and which way: up (1), down (-1), or 0 for a choice.
 *  On the ground floor both flights meet at the foot, so walking in asks which way (the «Сходи» menu) instead of guessing from the push:
 *  from anywhere in the bay in front of the stairs, left or right of the foot. Upstairs the only way is down, in the cellar up. */
export function stairEntry(p: Point, floor: InteriorFloor, dx: number, dz: number): 1 | -1 | 0 | null {
  if ((room && floor === 'upper') || floor === 'maze') return null;
  const foot = stairSpot(FLOOR_HEIGHT[floor]), gx = foot.x - p.x, gz = foot.z - p.z, d = Math.hypot(gx, gz), n = Math.hypot(dx, dz);
  // Only from the front and mostly northwards: the foot faces south on every floor, so walking along the corridor past it does not
  // step on, while any push into the stairs near the foot does (it need not aim at the foot itself, which is hard with the camera turned).
  if (!n || d > (floor === 'ground' ? 1.6 : 1) || dz > -0.5 * n || gz > 0.05) return null;
  if (floor === 'upper') return -1;
  if (floor === 'basement') return 1;
  return 0;
}
/** How high the step over (x, z) stands above the floor its flight starts from, if any. Every floor's flight starts due south and turns once. */
export function stepUnder(x: number, z: number): number {
  const dx = x - STAIR_CENTER.x, dz = z - STAIR_CENTER.z, r = Math.hypot(dx, dz);
  if (r < 0.1 || r > 0.85) return 0;
  const turn = Math.PI * 2, t = (((Math.atan2(dz, dx) - Math.PI / 2) % turn) + turn) % turn;
  return (Math.round(t / (turn / 16)) % 16) * (FLOOR_HEIGHT.upper / 16);
}
/** Walking past the foot of the stairs on the ground floor or in the cellar: the low steps are stood on, the high ones walked under. */
export const stairLift = (x: number, z: number, floor: InteriorFloor): number => {
  if (floor === 'upper' || floor === 'maze') return 0;
  const h = stepUnder(x, z);
  return h < 0.6 ? h : 0;
};
/** Which floor is seen from a camera at height `y`: the one whose floor is below it. */
export const floorSeenAt = (y: number): InteriorFloor => (y >= FLOOR_HEIGHT.upper - 0.04 ? 'upper' : y >= -0.04 ? 'ground' : 'basement');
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
