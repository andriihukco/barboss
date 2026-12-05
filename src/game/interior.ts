import { NavGrid, type Point, type Rect } from './logic';
import { createNav } from './layout';
import { THEME } from './theme';

export type InteriorFloor = 'ground' | 'upper' | 'basement';
export const FLOORS: InteriorFloor[] = ['ground', 'upper', 'basement'];
export const FLOOR_HEIGHT: Record<InteriorFloor, number> = { ground: 0, upper: 3.8, basement: -3.8 };
export const STAIR_LANDING: Point = { x: 0, z: -13.2 };

const COLS = 7, ROWS = 5, CELL = 3, X0 = -10.5, Z0 = -10.5, DOOR = 1.2, WALL = 0.12;
const index = (x: number, z: number) => z * COLS + x;
const cellAt = (x: number, z: number) => ({ x: X0 + (x + 0.5) * CELL, z: Z0 + (z + 0.5) * CELL });

export interface InteriorRoom extends Point { id: string; col: number; row: number }
export interface InteriorWall extends Rect { axis: 'x' | 'z'; length: number }
export interface InteriorDoor { axis: 'x' | 'z'; at: number; center: number }
export interface InteriorProp extends Rect { id: string; room: string; model: string; yaw: number; blocks: boolean }
export interface FloorPlan { floor: Exclude<InteriorFloor, 'ground'>; rooms: InteriorRoom[]; walls: InteriorWall[]; doors: InteriorDoor[]; props: InteriorProp[]; nav: NavGrid; entry: Point; obstacles: Rect[] }

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = state;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function carve(floor: FloorPlan['floor']): Set<string> {
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, seen = new Set([index(3, 0)]), links = new Set<string>(), rnd = random(floor === 'upper' ? 0x617572 : 0x626173);
  const todo = [index(3, 0)];
  while (todo.length) {
    const here = todo[todo.length - 1], x = here % COLS, z = Math.floor(here / COLS);
    const next = dirs.map(([dx, dz]) => ({ x: x + dx, z: z + dz })).filter((p) => p.x >= 0 && p.x < COLS && p.z >= 0 && p.z < ROWS && !seen.has(index(p.x, p.z)));
    if (!next.length) { todo.pop(); continue; }
    const p = next[Math.floor(rnd() * next.length)], there = index(p.x, p.z);
    links.add(`${Math.min(here, there)}:${Math.max(here, there)}`); seen.add(there); todo.push(there);
  }
  return links;
}

function segments(axis: 'x' | 'z', at: number, start: number, end: number, opening?: number): InteriorWall[] {
  const make = (a: number, b: number): InteriorWall[] => b - a < 0.02 ? [] : [{
    axis, x: axis === 'x' ? (a + b) / 2 : at, z: axis === 'z' ? (a + b) / 2 : at,
    w: axis === 'x' ? b - a : WALL, d: axis === 'z' ? b - a : WALL, length: b - a,
  }];
  if (opening === undefined) return make(start, end);
  const half = DOOR / 2;
  return [...make(start, opening - half), ...make(opening + half, end)];
}

function decorate(floor: FloorPlan['floor'], rooms: InteriorRoom[], doors: InteriorDoor[]): InteriorProp[] {
  const sizes: Record<string, [number, number]> = {
    'manor-fireplace': [2.1, 0.8], 'shelf-unit': [1.2, 0.45], 'back-shelf': [1.68, 0.44],
    'lobby-sofa': [1.72, 0.84], 'lobby-table': [1, 0.55], armchair: [0.8, 0.84],
    'parlour-plant': [1.15, 1.12], 'floor-planter': [0.99, 0.91],
    'upright-cabinet': [0.68, 0.88], 'medicine-cabinet': [1.02, 0.46],
    'torchiere-lamp': [0.37, 0.37], carpet: [2, 3.11],
  };
  const designs = floor === 'upper'
    ? [
      { col: 3, row: 1, wall: ['manor-fireplace', 'shelf-unit'], table: true },
      { col: 5, row: 3, wall: ['lobby-sofa', 'armchair', 'parlour-plant'], table: true, rug: true },
      { col: 1, row: 4, wall: ['lobby-sofa', 'floor-planter'], table: true, rug: true },
      { col: 5, row: 0, wall: ['shelf-unit', 'armchair'], table: true },
    ]
    : [
      { col: 3, row: 1, wall: ['back-shelf', 'upright-cabinet'], table: false },
      { col: 5, row: 3, wall: ['upright-cabinet', 'shelf-unit'], table: true },
      { col: 1, row: 4, wall: ['shelf-unit', 'medicine-cabinet'], table: true },
      { col: 5, row: 0, wall: ['torchiere-lamp', 'back-shelf'], table: false },
    ];
  return designs.flatMap(({ col, row, wall, table, rug }) => {
    const room = rooms.find((p) => p.col === col && p.row === row)!;
    const edges = [
      { axis: 'x' as const, at: Z0 + row * CELL, center: room.x, nx: 0, nz: -1, yaw: 0 },
      { axis: 'z' as const, at: X0 + (col + 1) * CELL, center: room.z, nx: 1, nz: 0, yaw: -Math.PI / 2 },
      { axis: 'x' as const, at: Z0 + (row + 1) * CELL, center: room.x, nx: 0, nz: 1, yaw: Math.PI },
      { axis: 'z' as const, at: X0 + col * CELL, center: room.z, nx: -1, nz: 0, yaw: Math.PI / 2 },
    ];
    const closed = edges.filter((side) => !doors.some((door) => door.axis === side.axis && Math.abs(door.at - side.at) < 0.01 && Math.abs(door.center - side.center) < 0.01));
    const props: Omit<InteriorProp, 'id' | 'room'>[] = [];
    let anchor: { nx: number; nz: number; yaw: number; inset: number; depth: number } | undefined;
    for (const [i, model] of wall.entries()) {
      const edge = closed[i];
      if (!edge) break;
      const [width, depth] = sizes[model], rotated = edge.axis === 'z', inset = CELL / 2 - depth / 2 - 0.06;
      props.push({
        model, x: room.x + edge.nx * inset, z: room.z + edge.nz * inset, yaw: edge.yaw,
        w: rotated ? depth : width, d: rotated ? width : depth, blocks: true,
      });
      if (!anchor) anchor = { nx: edge.nx, nz: edge.nz, yaw: edge.yaw, inset, depth };
    }
    if (table && anchor) {
      const depth = sizes['lobby-table'][1], inset = anchor.inset - anchor.depth / 2 - depth / 2 - 0.46;
      const rotated = Math.abs(anchor.yaw) === Math.PI / 2;
      props.push({
        model: 'lobby-table', x: room.x + anchor.nx * inset, z: room.z + anchor.nz * inset, yaw: anchor.yaw,
        w: rotated ? depth : sizes['lobby-table'][0], d: rotated ? sizes['lobby-table'][0] : depth, blocks: true,
      });
    }
    if (rug) props.push({ model: 'carpet', x: room.x, z: room.z, yaw: 0, w: sizes.carpet[0], d: sizes.carpet[1], blocks: false });
    return props.map((prop, i) => ({ ...prop, id: `${floor}-${row}-${col}-${i}`, room: `${floor}-${row}-${col}` }));
  });
}

function buildPlan(floor: FloorPlan['floor']): FloorPlan {
  const links = carve(floor), rooms = Array.from({ length: COLS * ROWS }, (_, i) => {
    const col = i % COLS, row = Math.floor(i / COLS), p = cellAt(col, row);
    return { ...p, col, row, id: `${floor}-${row}-${col}` };
  }), walls: InteriorWall[] = [], doors: InteriorDoor[] = [], connected = (a: number, b: number) => links.has(`${Math.min(a, b)}:${Math.max(a, b)}`);
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const here = index(col, row), p = cellAt(col, row), left = X0 + col * CELL, right = left + CELL, back = Z0 + row * CELL, front = back + CELL;
    if (col === 0) walls.push(...segments('z', left, back, front));
    if (row === 0) walls.push(...segments('x', back, left, right, col === 3 ? 0 : undefined));
    if (col < COLS - 1 && connected(here, index(col + 1, row))) doors.push({ axis: 'z', at: right, center: p.z });
    else if (col === COLS - 1 || !connected(here, index(col + 1, row))) walls.push(...segments('z', right, back, front));
    if (row < ROWS - 1 && connected(here, index(col, row + 1))) doors.push({ axis: 'x', at: front, center: p.x });
    else if (row === ROWS - 1 || !connected(here, index(col, row + 1))) walls.push(...segments('x', front, left, right));
  }
  doors.push({ axis: 'x', at: Z0, center: 0 });

  const props = decorate(floor, rooms, doors);
  const entry: Point = { x: 0, z: -13.2 }, tunnelLength = (Z0 - entry.z);
  walls.push(
    { axis: 'z', x: -0.66, z: entry.z + tunnelLength / 2, w: WALL, d: tunnelLength, length: tunnelLength },
    { axis: 'z', x: 0.66, z: entry.z + tunnelLength / 2, w: WALL, d: tunnelLength, length: tunnelLength },
  );
  const obstacles: Rect[] = [...walls, ...props.filter((prop) => prop.blocks)].map(({ x, z, w, d }) => ({ x, z, w, d }));
  return { floor, rooms, walls, doors, props, nav: new NavGrid(-12, 12, -14.5, 5.2, obstacles), entry, obstacles };
}

const plans: Record<FloorPlan['floor'], FloorPlan> = {
  upper: buildPlan('upper'),
  basement: buildPlan('basement'),
};

export function floorPlan(floor: Exclude<InteriorFloor, 'ground'>): FloorPlan { return plans[floor]; }
/** Where the Christmas trees stand upstairs and in the cellar: a free corner of the lounge and the guest room. */
const treeCache = new Map<FloorPlan['floor'], { spots: Point[]; nav: NavGrid }>();
function trees(floor: FloorPlan['floor']): { spots: Point[]; nav: NavGrid } {
  let hit = treeCache.get(floor);
  if (hit) return hit;
  const plan = plans[floor], spots: Point[] = [];
  for (const [col, row] of [[5, 3], [1, 4]]) {
    const room = plan.rooms.find((r) => r.col === col && r.row === row)!;
    const corner = ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).map(([a, b]) => ({ x: room.x + a * 1.0, z: room.z + b * 1.0 })).find((c) =>
      !plan.obstacles.some((o) => Math.abs(o.x - c.x) < o.w / 2 + 0.55 && Math.abs(o.z - c.z) < o.d / 2 + 0.55) && !plan.doors.some((d) => Math.hypot((d.axis === 'x' ? d.center : d.at) - c.x, (d.axis === 'x' ? d.at : d.center) - c.z) < 1.3));
    if (corner) spots.push(corner);
  }
  hit = { spots, nav: new NavGrid(-12, 12, -14.5, 5.2, [...plan.obstacles, ...spots.map((c) => ({ x: c.x, z: c.z, w: 0.7, d: 0.7 }))]) };
  treeCache.set(floor, hit);
  return hit;
}
export const christmasTreesOn = (floor: FloorPlan['floor']): Point[] => (THEME.christmas ? trees(floor).spots : []);
export function navForFloor(floor: InteriorFloor, stage = 0): NavGrid { return floor === 'ground' ? createNav(stage) : THEME.christmas ? trees(floor).nav : plans[floor].nav; }
