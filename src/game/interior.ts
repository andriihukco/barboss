import { NavGrid, type Point } from './logic';
import { createNav } from './layout';
import { THEME } from './theme';
import { STAIR_CENTER, buildPlan, roomExit, type FloorId, type FloorLayout, type FloorPlan, type GridSize } from './floor-layout';
import { DEFAULT_LAYOUTS } from './floor-designs';

export type InteriorFloor = 'ground' | 'upper' | 'basement';
export const FLOORS: InteriorFloor[] = ['ground', 'upper', 'basement'];
export const FLOOR_HEIGHT: Record<InteriorFloor, number> = { ground: 0, upper: 3.8, basement: -3.8 };
/** Where the player stands when they arrive by the stairs, on every floor. */
export const STAIR_LANDING: Point = { x: 0, z: -13.2 };
/** Where the player stands on arriving by the stairs: in the corridor on the ground floor, in the stairwell's front on the floors above and below. */
export const landingFor = (floor: InteriorFloor): Point => (room && floor === 'upper' ? roomExit(room) : floor === 'ground' ? STAIR_LANDING : { x: 0, z: -11.9 });
/** The area in front of the stairs: near it the player is offered "up" and "down". On the ground floor the stairs stand in the service corridor behind the rooms. */
export function nearStairs(p: Point, floor: InteriorFloor): boolean {
  // In a room of a player the way out is a pad just inside the south wall.
  if (room && floor === 'upper') { const at = roomExit(room); return Math.abs(p.x - at.x) <= 1.4 && p.z >= at.z - 0.9 && p.z <= at.z + 0.9; }
  return Math.abs(p.x) <= 1.4 && (floor === 'ground' ? p.z <= -12.65 && p.z >= -14.7 : p.z <= -10.9 && p.z >= -14.4);
}
/** The spiral stairs: one full turn a floor, round a column, on this radius. Every floor's top step is due south, towards the landing. */
export const STAIR_RADIUS = 0.465;
/** The angle round the column at height `y`: it grows going up, and is the same (due south, +z) at every floor. */
export const stairAngle = (y: number): number => Math.PI / 2 + (y / FLOOR_HEIGHT.upper) * Math.PI * 2;
export interface StairPoint { x: number; y: number; z: number }
/** Where the stairs are entered on a floor: just south of their foot, in the corridor downstairs and in the gap of the rail upstairs. */
const stairFront = (floor: InteriorFloor, y: number): StairPoint => ({ x: STAIR_CENTER.x, y, z: floor === 'ground' ? -12.95 : -12.4 });
/** The way along the stairs from one floor to another, points with heights: onto the foot, round the column step by step, and off to the landing. */
export function stairWay(from: InteriorFloor, to: InteriorFloor): StairPoint[] {
  const y0 = FLOOR_HEIGHT[from], y1 = FLOOR_HEIGHT[to], turns = Math.abs(y1 - y0) / FLOOR_HEIGHT.upper, n = Math.max(1, Math.round(turns * 24)), way = [stairFront(from, y0)];
  for (let i = 0; i <= n; i++) { const y = y0 + ((y1 - y0) * i) / n, a = stairAngle(y); way.push({ x: STAIR_CENTER.x + Math.cos(a) * STAIR_RADIUS, y, z: STAIR_CENTER.z + Math.sin(a) * STAIR_RADIUS }); }
  way.push(stairFront(to, y1));
  if (to !== 'ground') { const land = landingFor(to); way.push({ x: land.x, y: y1, z: land.z }); }
  return way;
}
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
  treeCache.clear();
}
export const floorLayout = (floor: FloorId): FloorLayout => layouts[floor];
export function floorPlan(floor: Exclude<InteriorFloor, 'ground'>): FloorPlan { return plans[floor]; }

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
export function navForFloor(floor: InteriorFloor, stage = 0): NavGrid { return floor === 'ground' ? createNav(stage) : THEME.christmas && !(room && floor === 'upper') ? trees(floor).nav : plans[floor].nav; }
