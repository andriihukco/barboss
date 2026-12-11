/** Задзеркалля: an endless layer of rooms under the bar. Everything here is worked out from a seed and a room's place, so the
 * browser and the server build the same rooms without sending them: room (i, j) is the same for everybody on the same day. */
import type { Point, Rect } from './logic';

/** Metres of one room, wall to wall; the walls' thickness; a doorway's width; the rooms' height. */
export const CELL = 6, WALL_T = 0.2, DOOR = 1.6, MAZE_H = 2.7;
/** The maze lies far under the cellar: nothing of the bar is ever in sight from it. */
export const MAZE_Y = -40;
/** Every sixth row and column is a long open hallway, so every room joins the rest and nobody is shut in near the entrance. */
const HALL = 6;
/** Rooms a player sees and hears others in, in every direction: beyond it nobody is sent their moves. */
export const NEAR_ROOMS = 3;
/** A new maze for everybody each day at 06:00 Kyiv time. */
const DAY_SHIFT = 6 * 3600_000;

/** A whole number from up to four whole numbers: the same answer every time, spread evenly. */
export function hash(a: number, b = 0, c = 0, d = 0): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ Math.imul(d | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); h ^= h >>> 15;
  return h >>> 0;
}
/** A fraction 0..1 from the same numbers. */
export const chance = (a: number, b = 0, c = 0, d = 0): number => hash(a, b, c, d) / 4294967296;

/** Kyiv's day, counted from 06:00 to 06:00; Kyiv is UTC+2 in winter and UTC+3 in summer, an hour off near the change does no harm. */
export function mazeDay(now = Date.now()): number { return Math.floor((now + 2 * 3600_000 - DAY_SHIFT) / 86_400_000); }
/** The seed of a day's maze: the same for everybody. */
export const mazeSeed = (now = Date.now()): number => hash(mazeDay(now), 0x5eed) & 0x7fffffff;

export interface Cell { i: number; j: number }
/** The room a point is in. Room (0, 0) is the entrance, centred on x 0, z 0. */
export const cellAt = (x: number, z: number): Cell => ({ i: Math.floor(x / CELL + 0.5), j: Math.floor(z / CELL + 0.5) });
export const cellCenter = (c: Cell): Point => ({ x: c.i * CELL, z: c.j * CELL });
/** How far a room is from the entrance, in rooms walked. */
export const depthOf = (c: Cell): number => Math.abs(c.i) + Math.abs(c.j);
export const sameCell = (a: Cell, b: Cell): boolean => a.i === b.i && a.j === b.j;

/** Whether the doorway between room (i, j) and its east (`e`) or south (`s`) neighbour is open. */
export function doorOpen(seed: number, i: number, j: number, side: 'e' | 's'): boolean {
  // The hallways along every sixth row and column are always open, and so is every door of the entrance room.
  if (side === 'e' ? j % HALL === 0 : i % HALL === 0) return true;
  if ((i === 0 && j === 0) || (side === 'e' ? i === -1 && j === 0 : i === 0 && j === -1)) return true;
  return chance(seed, i, j, side === 'e' ? 1 : 2) < 0.58;
}
/** The four doorways of a room: north (-z), south (+z), west (-x), east (+x). */
export function doorsOf(seed: number, c: Cell): { n: boolean; s: boolean; w: boolean; e: boolean } {
  return { n: doorOpen(seed, c.i, c.j - 1, 's'), s: doorOpen(seed, c.i, c.j, 's'), w: doorOpen(seed, c.i - 1, c.j, 'e'), e: doorOpen(seed, c.i, c.j, 'e') };
}

/** What a room holds. Machines are the bar's own: they work here as upstairs. Golden, flipped and cat rooms are rare. */
export type RoomKind = 'entry' | 'empty' | 'pillars' | 'lounge' | 'arcade' | 'pinball' | 'dice' | 'piano' | 'golden' | 'flip' | 'cat';
export function roomKind(seed: number, c: Cell): RoomKind {
  if (c.i === 0 && c.j === 0) return 'entry';
  const d = depthOf(c), h = hash(seed, c.i, c.j, 7) % 10000;
  if (d >= 12 && h < 34) return 'golden';
  if (d >= 6 && h >= 34 && h < 68) return 'flip';
  if (d >= 3 && h >= 68 && h < 118) return 'cat';
  const k = h % 100;
  return k < 4 ? 'arcade' : k < 6 ? 'pinball' : k < 9 ? 'dice' : k < 11 ? 'piano' : k < 27 ? 'lounge' : k < 45 ? 'pillars' : 'empty';
}

/** A piece of furniture: its model, place and turn, and what a tap on it does (a machine's action), if anything. */
export interface MazeProp { model: string; x: number; z: number; yaw: number; w: number; d: number; act?: 'catch' | 'snake' | 'pinball' | 'dice' | 'piano'; spot?: Point & { yaw: number } }
/** The furniture of a room, in world metres. A machine stands against the north wall, its player facing it. */
export function propsOf(seed: number, c: Cell): MazeProp[] {
  const k = roomKind(seed, c), { x, z } = cellCenter(c), back = z - CELL / 2 + 0.75, out: MazeProp[] = [];
  const machine = (model: string, w: number, d: number, act: MazeProp['act'], dx = 0): void => { out.push({ model, x: x + dx, z: back, yaw: 0, w, d, act, spot: { x: x + dx, z: back + d / 2 + 0.55, yaw: Math.PI } }); };
  if (k === 'arcade') { machine('upright-cabinet', 0.68, 0.88, 'catch', -0.6); machine('upright-cabinet', 0.68, 0.88, 'snake', 0.6); }
  else if (k === 'pinball') machine('pinball-machine', 0.78, 1.4, 'pinball');
  else if (k === 'piano') out.push({ model: 'grand-piano', x, z: z - 0.6, yaw: 0, w: 1.5, d: 2, act: 'piano', spot: { x, z: z + 0.95, yaw: Math.PI } });
  else if (k === 'dice') out.push({ model: 'bistro-table', x, z, yaw: 0, w: 0.6, d: 0.6, act: 'dice', spot: { x, z: z + 0.75, yaw: Math.PI } });
  else if (k === 'lounge') {
    out.push({ model: 'lobby-sofa', x, z: back, yaw: 0, w: 1.72, d: 0.84 }, { model: 'mood-lamp', x: x + 1.4, z: back, yaw: 0, w: 0.16, d: 0.16 });
    if (chance(seed, c.i, c.j, 11) < 0.5) out.push({ model: 'parlour-plant', x: x - 2.2, z: z + 2.1, yaw: 0, w: 0.5, d: 0.5 });
  } else if (k === 'pillars') for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push({ model: 'pillar', x: x + a * 1.5, z: z + b * 1.5, yaw: 0, w: 0.4, d: 0.4 });
  else if (k === 'golden') out.push({ model: 'chest', x, z: z - 1.4, yaw: 0, w: 0.9, d: 0.6 });
  else if (k === 'flip') out.push({ model: 'armchair', x: x - 1, z: z - 1, yaw: 0.6, w: 0.8, d: 0.84 });
  return out;
}

/** What can be found. Common finds are each player's own; rare ones (`shared`) are one for the hall and pay everyone in the room. */
export type FindKind = 'star-cherry' | 'silver-mint' | 'night-lime' | 'fire-pepper' | 'gold-honey' | 'star' | 'chest' | 'stash';
export interface FindInfo { name: string; shared: boolean; color: string; /** Stars it pays, for the rare ones. */ stars: number }
export const FIND: Record<FindKind, FindInfo> = {
  'star-cherry': { name: 'Зоряна вишня', shared: false, color: '#ff4f7b', stars: 0 },
  'silver-mint': { name: 'Срібна м’ята', shared: false, color: '#b9f3df', stars: 0 },
  'night-lime': { name: 'Нічний лайм', shared: false, color: '#9be15d', stars: 0 },
  'fire-pepper': { name: 'Вогняний перчик', shared: false, color: '#ff7a2f', stars: 0 },
  'gold-honey': { name: 'Золотий мед', shared: false, color: '#ffc83d', stars: 0 },
  star: { name: 'Зірка', shared: true, color: '#fff3a8', stars: 1 },
  chest: { name: 'Скриня золотої кімнати', shared: true, color: '#ffd45c', stars: 5 },
  stash: { name: 'Схованка кота', shared: true, color: '#f7b3ff', stars: 2 },
};
/** The ingredients, from the commonest to the rarest, and the depth each begins at. */
const INGREDIENTS: [FindKind, number][] = [['star-cherry', 0], ['silver-mint', 3], ['night-lime', 8], ['fire-pepper', 15], ['gold-honey', 30]];
export const INGREDIENT_KINDS: FindKind[] = INGREDIENTS.map(([k]) => k);
/** Finds a player may pick up in a day: ingredients, and stars (a chest's or a stash's count in). The server holds both. */
export const DAY_FINDS = 40, DAY_STARS = 15;
/** How close the player must stand to pick a find up; the server allows a little more, for the delay of the network. */
export const PICK_R = 0.9, PICK_SLACK = 1.8;

export interface Find { id: string; kind: FindKind; x: number; z: number; cell: Cell }
/** The spots in a room a find may lie on: off the walls, the doorways' lines and the furniture. */
const SPOTS: [number, number][] = [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9], [0, 2.1], [-2.1, 0], [2.1, 0]];
/** The finds of a room. Ids are the room and a slot ("4,-7,1"); a cat's stash is "i,j,cat". */
export function findsIn(seed: number, c: Cell): Find[] {
  const k = roomKind(seed, c), d = depthOf(c), { x, z } = cellCenter(c), out: Find[] = [];
  if (k === 'entry') return out;
  if (k === 'golden') return [{ id: `${c.i},${c.j},0`, kind: 'chest', x, z: z - 0.8, cell: c }];
  const props = propsOf(seed, c), free = SPOTS.filter(([a, b]) => !props.some((p) => Math.abs(x + a - p.x) < p.w / 2 + 0.6 && Math.abs(z + b - p.z) < p.d / 2 + 0.6));
  const n = chance(seed, c.i, c.j, 21) < 0.55 ? 1 : chance(seed, c.i, c.j, 22) < 0.35 ? 2 : 0;
  for (let s = 0; s < Math.min(n, free.length); s++) {
    const r = chance(seed, c.i, c.j, 30 + s), spot = free[hash(seed, c.i, c.j, 40 + s) % free.length];
    if (out.some((f) => f.x === x + spot[0] && f.z === z + spot[1])) continue;
    // About one room in ten deep enough has a star; otherwise an ingredient, the rarer ones only further in and less often.
    let kind: FindKind;
    if (d >= 2 && r < 0.1) kind = 'star';
    else { const open = INGREDIENTS.filter(([, from]) => d >= from), pick = Math.min(open.length - 1, Math.floor(Math.pow(chance(seed, c.i, c.j, 50 + s), 2.2) * open.length)); kind = open[open.length - 1 - pick][0]; }
    out.push({ id: `${c.i},${c.j},${s}`, kind, x: x + spot[0], z: z + spot[1], cell: c });
  }
  return out;
}

/** A cat room's cat leads two or three rooms on through open doors to its stash. The way, room by room, ending in the stash's room. */
export function catWay(seed: number, c: Cell): Cell[] {
  const way = [c];
  let at = c;
  const steps = 2 + (hash(seed, c.i, c.j, 60) % 2);
  for (let s = 0; s < steps; s++) {
    const o = doorsOf(seed, at), next = ([[o.n, 0, -1], [o.s, 0, 1], [o.w, -1, 0], [o.e, 1, 0]] as const).filter(([open, di, dj]) => open && !way.some((w) => w.i === at.i + di && w.j === at.j + dj));
    if (!next.length) break;
    const [, di, dj] = next[hash(seed, at.i, at.j, 61 + s) % next.length];
    at = { i: at.i + di, j: at.j + dj }; way.push(at);
  }
  return way;
}
/** The stash at the end of a cat's way, if the cat room leads anywhere. */
export function catStash(seed: number, c: Cell): Find | null {
  if (roomKind(seed, c) !== 'cat') return null;
  const way = catWay(seed, c), end = way[way.length - 1];
  if (way.length < 2) return null;
  const { x, z } = cellCenter(end);
  return { id: `${c.i},${c.j},cat`, kind: 'stash', x: x + 0.8, z: z + 0.8, cell: end };
}
/** A find by its id, as the server checks it: it must be one the seed really put there. */
export function findById(seed: number, id: string): Find | null {
  const m = /^(-?\d{1,6}),(-?\d{1,6}),(\d|cat)$/.exec(id);
  if (!m) return null;
  const c = { i: Number(m[1]), j: Number(m[2]) };
  if (m[3] === 'cat') return catStash(seed, c);
  return findsIn(seed, c).find((f) => f.id === id) ?? null;
}

/** The walls of a room as rectangles (world metres): each side is whole, or two pieces either side of its doorway. Furniture too. */
export function wallsOf(seed: number, c: Cell): Rect[] {
  const { x, z } = cellCenter(c), h = CELL / 2, o = doorsOf(seed, c), side = (DOOR / 2), out: Rect[] = [];
  const piece = (cx: number, cz: number, along: 'x' | 'z', open: boolean): void => {
    if (!open) { out.push(along === 'x' ? { x: cx, z: cz, w: CELL + WALL_T, d: WALL_T } : { x: cx, z: cz, w: WALL_T, d: CELL + WALL_T }); return; }
    const len = h - side, mid = side + len / 2;
    for (const k of [-1, 1]) out.push(along === 'x' ? { x: cx + k * mid, z: cz, w: len + WALL_T / 2, d: WALL_T } : { x: cx, z: cz + k * mid, w: WALL_T, d: len + WALL_T / 2 });
  };
  piece(x, z - h, 'x', o.n); piece(x, z + h, 'x', o.s); piece(x - h, z, 'z', o.w); piece(x + h, z, 'z', o.e);
  for (const p of propsOf(seed, c)) out.push({ x: p.x, z: p.z, w: p.w, d: p.d });
  return out;
}
/** The top of a doorway; above it a strip of wall. */
export const DOOR_TOP = 2.15;
/** What stops the camera round room `c` and its neighbours: the walls (not the furniture) and the strip above every doorway; heights from the maze floor. */
export function lensWalls(seed: number, c: Cell): { x: number; z: number; w: number; d: number; y0: number; y1: number }[] {
  const out: { x: number; z: number; w: number; d: number; y0: number; y1: number }[] = [];
  for (const r of around(c, 1)) {
    const { x, z } = cellCenter(r), h = CELL / 2, o = doorsOf(seed, r), side = DOOR / 2;
    // Each room gives its north and west sides; the south and east ones are its neighbours' (all 9 rooms' own sides, plus the far edges).
    const piece = (cx: number, cz: number, along: 'x' | 'z', open: boolean): void => {
      const box = (px: number, pz: number, len: number, y0: number, y1: number) => out.push(along === 'x' ? { x: px, z: pz, w: len, d: WALL_T, y0, y1 } : { x: px, z: pz, w: WALL_T, d: len, y0, y1 });
      if (!open) return void box(cx, cz, CELL + WALL_T, 0, MAZE_H);
      const len = h - side, mid = side + len / 2;
      for (const k of [-1, 1]) box(along === 'x' ? cx + k * mid : cx, along === 'x' ? cz : cz + k * mid, len + WALL_T / 2, 0, MAZE_H);
      box(cx, cz, DOOR, DOOR_TOP, MAZE_H);
    };
    piece(x, z - h, 'x', o.n); piece(x - h, z, 'z', o.w);
    if (r.j === c.j + 1) piece(x, z + h, 'x', o.s);
    if (r.i === c.i + 1) piece(x + h, z, 'z', o.e);
  }
  return out;
}
/** Whether a point in the maze is inside a wall or a piece of furniture, with `pad` metres kept from both. */
export function mazeBlocked(seed: number, x: number, z: number, pad = 0.2): boolean {
  const c = cellAt(x, z);
  for (const r of wallsOf(seed, c)) if (Math.abs(x - r.x) < r.w / 2 + pad && Math.abs(z - r.z) < r.d / 2 + pad) return true;
  // Near a side the neighbour's furniture never reaches, but its walls do: they are the same walls, already counted.
  return false;
}
/** The rooms around a room, `r` in every direction, nearest first. */
export function around(c: Cell, r: number): Cell[] {
  const out: Cell[] = [];
  for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) out.push({ i: c.i + di, j: c.j + dj });
  return out.sort((a, b) => Math.abs(a.i - c.i) + Math.abs(a.j - c.j) - (Math.abs(b.i - c.i) + Math.abs(b.j - c.j)));
}
/** Whether two rooms are near enough for their people to see each other. */
export const nearRooms = (a: Cell, b: Cell): boolean => Math.max(Math.abs(a.i - b.i), Math.abs(a.j - b.j)) <= NEAR_ROOMS;
/** The piano of a piano room near a point, as the server checks a note: within reach of its bench. */
export function mazePianoNear(seed: number, x: number, z: number): boolean {
  const c = cellAt(x, z);
  return propsOf(seed, c).some((p) => p.act === 'piano' && p.spot && Math.hypot(p.spot.x - x, p.spot.z - z) < 2.2);
}
/** Where a player arrives in the maze: the entrance room, a little apart from the others. */
/** The mirror on the first room's north wall, facing in: everybody steps out of it, and walks to MAZE_START. */
export const MAZE_MIRROR: Point = { x: 1.9, z: -CELL / 2 + WALL_T / 2 + 0.06 };
/** The board of matches on the first room's north wall, left of the mirror: standing in front of it opens the team and queue sheet. */
export const MAZE_BOARD: Point = { x: -1.9, z: -CELL / 2 + WALL_T / 2 + 0.06 };
export const MAZE_START: Point & { yaw: number } = { x: 1.9, z: -1.1, yaw: 0 };
