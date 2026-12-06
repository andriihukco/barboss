import { NavGrid, type Point, type Rect } from './logic';
import { CATALOG_BY_MODEL } from './plan-types';
import { SIZE } from './layout';

/** The upper floor and the cellar: a 7 x 5 grid of 3 m cells, reached through the stairwell north of the middle column. The admin edits these as data. */
export type FloorId = 'upper' | 'basement';
export const COLS = 7, ROWS = 5, CELL = 3, X0 = -10.5, Z0 = -10.5, DOOR = 1.2, WALL = 0.12;
/** The stairwell: one cell wide, behind the entry door in the north wall of the middle column. */
export const STAIRWELL = { x0: -1.5, x1: 1.5, z0: -14.5, z1: Z0 };
/** Where the spiral stairs stand, on every floor. */
export const STAIR_CENTER: Point = { x: 0, z: -13.55 };

export type Side = 'n' | 'e' | 's' | 'w' | 'c';
export const SIDES: Side[] = ['n', 'e', 's', 'w', 'c'];
/** A wall between two cells is a plain wall unless it is listed: `door` cuts a doorway, `open` takes the wall away. */
export type Link = 'door' | 'open';
/**
 * One piece of furniture. `side` is the wall of the cell it stands against (it faces into the room); `c` is the middle of the cell.
 * `shift` slides it along the wall (or across the cell for `c`), `inward` moves it away from the wall (along z for `c`), `turn` is quarter turns for `c`.
 */
export interface LayoutProp { id: string; model: string; col: number; row: number; side: Side; shift: number; inward: number; turn: number }
export interface FloorLayout {
  /** Room names, by `col,row` of the cell whose sign carries the name. */
  names: Record<string, string>;
  /** Walls between neighbours, by `col,row,e` (to the east) or `col,row,s` (to the south). */
  links: Record<string, Link>;
  props: LayoutProp[];
}

export interface InteriorRoom extends Point { id: string; col: number; row: number }
export interface InteriorWall extends Rect { axis: 'x' | 'z'; length: number }
export interface InteriorDoor { axis: 'x' | 'z'; at: number; center: number }
export interface InteriorProp extends Rect { id: string; room: string; model: string; yaw: number; blocks: boolean; /** Height of things that hang on a wall. */ y?: number }
export interface FloorPlan { floor: FloorId; rooms: InteriorRoom[]; walls: InteriorWall[]; doors: InteriorDoor[]; props: InteriorProp[]; nav: NavGrid; entry: Point; obstacles: Rect[]; names: { col: number; row: number; text: string }[] }

export const MAX_PROPS = 140, MAX_NAME = 28;
/** Models an admin may put on these floors: the hall's catalogue (the same models the hall plan uses) plus the wall shelf. */
export const sizeOf = (model: string): [number, number] => CATALOG_BY_MODEL.get(model)?.size ?? SIZE[model] ?? [1, 1];
export const knownModel = (model: string): boolean => CATALOG_BY_MODEL.has(model) || model === 'back-shelf';

export const cellAt = (col: number, row: number): Point => ({ x: X0 + (col + 0.5) * CELL, z: Z0 + (row + 0.5) * CELL });
export const linkKey = (col: number, row: number, to: 'e' | 's') => `${col},${row},${to}`;

function segments(axis: 'x' | 'z', at: number, start: number, end: number, opening?: number): InteriorWall[] {
  const make = (a: number, b: number): InteriorWall[] => b - a < 0.02 ? [] : [{
    axis, x: axis === 'x' ? (a + b) / 2 : at, z: axis === 'z' ? (a + b) / 2 : at,
    w: axis === 'x' ? b - a : WALL, d: axis === 'z' ? b - a : WALL, length: b - a,
  }];
  if (opening === undefined) return make(start, end);
  return [...make(start, opening - DOOR / 2), ...make(opening + DOOR / 2, end)];
}

const FACE: Record<Exclude<Side, 'c'>, { nx: number; nz: number; yaw: number }> = {
  n: { nx: 0, nz: -1, yaw: 0 }, e: { nx: 1, nz: 0, yaw: -Math.PI / 2 }, s: { nx: 0, nz: 1, yaw: Math.PI }, w: { nx: -1, nz: 0, yaw: Math.PI / 2 },
};

function place(floor: FloorId, p: LayoutProp): InteriorProp {
  const [width, depth] = sizeOf(p.model), c = cellAt(p.col, p.row), info = CATALOG_BY_MODEL.get(p.model);
  const base = { id: p.id, room: `${floor}-${p.row}-${p.col}`, model: p.model, blocks: info ? info.kind !== 'wall' : true, ...(info?.y !== undefined ? { y: info.y } : {}) };
  if (p.side === 'c') {
    const turned = p.turn % 2 === 1;
    return { ...base, x: c.x + p.shift, z: c.z + p.inward, yaw: (p.turn * Math.PI) / 2, w: turned ? depth : width, d: turned ? width : depth };
  }
  const f = FACE[p.side], inset = CELL / 2 - depth / 2 - 0.06 - p.inward, along = f.nx === 0;
  return { ...base, x: c.x + f.nx * inset + (along ? p.shift : 0), z: c.z + f.nz * inset + (along ? 0 : p.shift), yaw: f.yaw, w: along ? width : depth, d: along ? depth : width };
}

/** Walls, doorways, furniture and the walking grid of one floor. */
export function buildPlan(floor: FloorId, layout: FloorLayout): FloorPlan {
  const rooms: InteriorRoom[] = Array.from({ length: COLS * ROWS }, (_, i) => { const col = i % COLS, row = Math.floor(i / COLS); return { ...cellAt(col, row), col, row, id: `${floor}-${row}-${col}` }; });
  const walls: InteriorWall[] = [], doors: InteriorDoor[] = [];
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const p = cellAt(col, row), left = X0 + col * CELL, right = left + CELL, back = Z0 + row * CELL, front = back + CELL;
    if (col === 0) walls.push(...segments('z', left, back, front));
    if (row === 0) walls.push(...segments('x', back, left, right, col === 3 ? 0 : undefined));
    if (col === COLS - 1) walls.push(...segments('z', right, back, front));
    else {
      const link = layout.links[linkKey(col, row, 'e')];
      if (link === 'door') { doors.push({ axis: 'z', at: right, center: p.z }); walls.push(...segments('z', right, back, front, p.z)); } else if (link !== 'open') walls.push(...segments('z', right, back, front));
    }
    if (row === ROWS - 1) walls.push(...segments('x', front, left, right));
    else {
      const link = layout.links[linkKey(col, row, 's')];
      if (link === 'door') { doors.push({ axis: 'x', at: front, center: p.x }); walls.push(...segments('x', front, left, right, p.x)); } else if (link !== 'open') walls.push(...segments('x', front, left, right));
    }
  }
  // The entry door of the stairwell, and the stairwell's own three walls.
  doors.push({ axis: 'x', at: Z0, center: 0 });
  const { x0, x1, z0, z1 } = STAIRWELL, len = z1 - z0;
  walls.push(
    { axis: 'z', x: x0, z: (z0 + z1) / 2, w: WALL, d: len, length: len },
    { axis: 'z', x: x1, z: (z0 + z1) / 2, w: WALL, d: len, length: len },
    { axis: 'x', x: 0, z: z0, w: x1 - x0, d: WALL, length: x1 - x0 },
  );
  const props = layout.props.map((p) => place(floor, p)), entry: Point = { x: 0, z: -11.9 };
  const obstacles: Rect[] = [...walls, ...props.filter((prop) => prop.blocks)].map(({ x, z, w, d }) => ({ x, z, w, d }));
  const names = Object.entries(layout.names).map(([key, text]) => { const [col, row] = key.split(',').map(Number); return { col, row, text }; });
  return { floor, rooms, walls, doors, props, nav: new NavGrid(-12, 12, -14.5, 5.2, obstacles), entry, obstacles, names };
}

/** What is wrong with a layout, in words an admin can act on. Empty means the floor can be walked and furnished as drawn. */
export function layoutProblems(floor: FloorId, layout: FloorLayout): string[] {
  const out: string[] = [], plan = buildPlan(floor, layout), name = (c: number, r: number) => `клітинка ${c + 1}:${r + 1}`;
  const doorZones = plan.doors.map((d): Rect => d.axis === 'x' ? { x: d.center, z: d.at, w: DOOR + 0.3, d: 1.1 } : { x: d.at, z: d.center, w: 1.1, d: DOOR + 0.3 });
  const hit = (a: Rect, b: Rect, pad = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + pad;
  const blocking = plan.props.filter((p) => p.blocks), src = new Map(layout.props.map((p) => [p.id, p]));
  for (const p of plan.props) {
    const at = src.get(p.id)!, label = `${CATALOG_BY_MODEL.get(p.model)?.label ?? p.model} (${name(at.col, at.row)})`;
    if (at.side !== 'c') {
      const link = at.side === 'e' ? (at.col < COLS - 1 ? layout.links[linkKey(at.col, at.row, 'e')] : undefined) : at.side === 's' ? (at.row < ROWS - 1 ? layout.links[linkKey(at.col, at.row, 's')] : undefined)
        : at.side === 'w' ? (at.col > 0 ? layout.links[linkKey(at.col - 1, at.row, 'e')] : undefined) : (at.row > 0 ? layout.links[linkKey(at.col, at.row - 1, 's')] : undefined);
      if (link === 'open') out.push(`${label}: біля цієї сторони немає стіни`);
    }
    if (Math.abs(p.x) > 10.4 || p.z < Z0 - 0.01 || p.z > 4.4) out.push(`${label}: за межами поверху`);
    if (p.blocks && doorZones.some((z) => hit(p, z))) out.push(`${label}: заважає проходу в двері`);
    if (p.blocks && hit(p, { x: 0, z: -11.6, w: 2.4, d: 2.2 })) out.push(`${label}: стоїть перед сходами`);
  }
  for (let i = 0; i < blocking.length; i++) for (let j = i + 1; j < blocking.length; j++) if (hit(blocking[i], blocking[j], -0.02)) {
    const a = src.get(blocking[i].id)!, b = src.get(blocking[j].id)!;
    out.push(`${CATALOG_BY_MODEL.get(a.model)?.label ?? a.model} і ${CATALOG_BY_MODEL.get(b.model)?.label ?? b.model} (${name(a.col, a.row)}) стоять один в одному`);
  }
  for (const room of plan.rooms) {
    const end = plan.nav.path(plan.entry, room).at(-1);
    if (!end || Math.hypot(end.x - room.x, end.z - room.z) > 1.7) out.push(`${name(room.col, room.row)}: до неї не можна дійти від сходів`);
  }
  return out;
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const bad = (): never => { throw new Error('bad_interior_settings'); };
const whole = (v: unknown, lo: number, hi: number): number => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : bad());
const metres = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1.5 ? Math.round(v * 100) / 100 : bad());

/** Checks a layout that came from a browser or the database. Throws `bad_interior_settings` on anything that is not one. */
export function sanitizeLayout(value: unknown): FloorLayout {
  if (!isRecord(value) || !isRecord(value.names) || !isRecord(value.links) || !Array.isArray(value.props) || value.props.length > MAX_PROPS) return bad();
  const names: Record<string, string> = {};
  for (const [key, text] of Object.entries(value.names)) {
    const m = /^(\d),(\d)$/.exec(key);
    if (!m || +m[1] >= COLS || +m[2] >= ROWS || typeof text !== 'string') return bad();
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
    if (clean) names[key] = clean;
  }
  const links: Record<string, Link> = {};
  for (const [key, link] of Object.entries(value.links)) {
    const m = /^(\d),(\d),([es])$/.exec(key);
    if (!m || (m[3] === 'e' ? +m[1] >= COLS - 1 || +m[2] >= ROWS : +m[1] >= COLS || +m[2] >= ROWS - 1) || (link !== 'door' && link !== 'open')) return bad();
    links[key] = link;
  }
  const seen = new Set<string>();
  const props = value.props.map((raw): LayoutProp => {
    if (!isRecord(raw) || typeof raw.id !== 'string' || !/^[\w-]{1,24}$/.test(raw.id) || seen.has(raw.id) || typeof raw.model !== 'string' || !knownModel(raw.model) || !SIDES.includes(raw.side as Side)) return bad();
    seen.add(raw.id);
    return { id: raw.id, model: raw.model, col: whole(raw.col, 0, COLS - 1), row: whole(raw.row, 0, ROWS - 1), side: raw.side as Side, shift: metres(raw.shift), inward: metres(raw.inward), turn: whole(raw.turn, 0, 3) };
  });
  return { names, links, props };
}
