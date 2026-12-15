import { NavGrid, type Point, type Rect } from './logic';
import { FLIGHTS, flightSolid } from './flights';
import { THEME } from './theme';
import { CATALOG_BY_MODEL, DOOR_MATERIALS, EMPTY_PLAN, SEATS_OF, TABLE_MODELS, sameKind, type DoorMaterial, type PlanConfig } from './plan-types';

/** The hall runs along x. Its right end (x = 7) is fixed; new sections open to the left, 7 m at a time. The street is at z > 5. */
export const RIGHT = 7, HALF_D = 5, BAY = 7, MAX_STAGE = 3, DOOR_X = 4.3, WALL_H = 3.6;
/** The way in: one 1.2 m opening in the street wall. */
export const ENTRIES = [DOOR_X] as const;
/** Which entry is nearest to x, and whether x is within `r` metres of any of them. */
export const nearEntry = (x: number, r = 0.6): number | null => ENTRIES.find((e) => Math.abs(x - e) < r) ?? null;
/**
 * The road across the front of the bar. It was 6.2 m wide (z 8.4 to 14.6); it is FAR metres wider now, and everything on its far side
 * (pavement, park, cafes, houses) stands FAR metres further back. Lane centres are where cars drive.
 */
export const FAR = 2.25;
export const ROAD = { z0: 8.4, z1: 14.6 + FAR, mid: 11.5 + FAR / 2, laneN: 10.55, laneS: 14.65 };
/**
 * The zebra across the road, 3 m wide, running 1.5 m onto each pavement; it ends at the park. Cars stop 1.5 m before it, and a police officer
 * patrols both pavements (src/game/patrol.ts). Standing on the road part of it while the people's light is red is a fine.
 */
export const CROSSING = { x: 9.9, w: 3, z0: 6.9, z1: 18.35 };
/** Where a car going in direction `dir` (+1 east, -1 west) stops: the x its nose may not pass. */
export const stopLine = (dir: 1 | -1): number => (dir > 0 ? CROSSING.x - CROSSING.w / 2 - 1.5 : CROSSING.x + CROSSING.w / 2 + 1.5);
/** True on the stripes between the kerbs, where the cars drive. */
export const onZebra = (p: { x: number; z: number }): boolean => Math.abs(p.x - CROSSING.x) < CROSSING.w / 2 && p.z > ROAD.z0 && p.z < ROAD.z1;
export const leftEdge = (stage: number) => -7 - BAY * stage;

/** Sections open before the room feels full, and close only well below that, so the wall does not flap. */
export const OPEN_AT = [10, 15, 20];
const CLOSE_AT = [6, 11, 16];
export function stageFor(people: number, now = 0): number {
  let s = now;
  while (s < MAX_STAGE && people >= OPEN_AT[s]) s++;
  while (s > 0 && people <= CLOSE_AT[s - 1]) s--;
  return s;
}

export interface Seat extends Point { yaw: number; h: number; kind: 'bar' | 'table'; stage: number }
export interface Prop { model: string; x: number; z: number; yaw: number; y?: number; stage: number; tint?: Record<string, string> }
export const SEATS: Seat[] = [], PROPS: Prop[] = [], TABLES: (Point & { stage: number; spot?: Point & { yaw: number } })[] = [];
/** Walls, trees and the like: never edited. Furniture takes its floor from `propSolid`, which is rebuilt whenever the plan changes. */
const fixedSolid: (Rect & { stage: number })[] = [], propSolid: (Rect & { stage: number })[] = [];
const PI = Math.PI;
/** Ash urns: by the smoking place, at the bus stop on the bar's side and at the one by the park. A butt dropped within BIN_REACH of one is in the bin. */
export const BINS: Point[] = [{ x: 2.4, z: 5.7 }, { x: -8.2, z: 7.8 }, { x: 3, z: 17.75 }];
export const BIN_REACH = 1.6;
/** The urn nearest to a point, and how far it is. */
export function nearestBin(p: Point): { bin: Point; d: number } { return BINS.map((bin) => ({ bin, d: Math.hypot(bin.x - p.x, bin.z - p.z) })).reduce((a, b) => (b.d < a.d ? b : a)); }
/** A thrown butt that comes down this close to an urn is in it. */
export const BIN_LAND = 0.9;
/** The farthest a butt flies; a snowball goes further. The server allows a little more, for the hall's late view of where the player stood. */
export const THROW_MAX = 7, SNOW_MAX = 14;
/** Where a thrown butt landed: in an urn or on the street. */
export const buttPlace = (at: Point): 'bin' | 'street' => (nearestBin(at).d <= BIN_LAND ? 'bin' : 'street');
/** The steel table for dirty glasses in the scullery, along its left wall: centre and size. An empty glass put down here earns aura. */
export const DISH_TABLE = { x: -1.28, z: -6.9, w: 0.56, d: 1.9 } as const;
/** Standing within reach of the dish table: in front of it, no further than an arm and a step. */
export const nearDishTable = (p: Point): boolean => p.x >= DISH_TABLE.x - 0.4 && p.x <= DISH_TABLE.x + 1.25 && Math.abs(p.z - DISH_TABLE.z) <= DISH_TABLE.d / 2 + 0.45;
/** The bus shelter on the pavement and the info pillar across the road: x, z. */
const SHELTER = [-11, 7.35] as const;
export const PILLAR = [-3.6, 15.6 + FAR] as const;
/** The timetable boards of the two bus stops, each on its own legs: between the shelter's bicycles and the planter on the bar's side, by the park's path across the road. */
export const BUS_BOARDS = [{ x: -6.85, z: 6.6 }, { x: 2.6, z: 15.0 + FAR }] as const;
/** The bench at the park's stop, facing the road. */
const STOP_BENCH = [4.6, 15.85 + FAR] as const;
/** Height of the bar top. */
export const COUNTER = 1.06;
/** Ground size of each model: width, depth. */
export const SIZE: Record<string, [number, number]> = { 'bar-counter': [3.08, 0.76], 'back-shelf': [1.68, 0.44], 'lobby-sofa': [1.72, 0.84], 'lobby-sofa-3': [2.42, 0.84], 'lobby-table': [1, 0.55], 'manor-fireplace': [2.1, 0.8], 'office-aquarium': [1.01, 0.42], 'torchiere-lamp': [0.37, 0.37], 'coat-stand': [0.4, 0.4], 'gumball-machine': [0.44, 0.42], 'hifi-stack': [0.52, 0.48], 'mood-lamp': [0.16, 0.16], 'flower-stand': [1.44, 0.71], 'bus-shelter': [4.66, 1.4], 'air-hockey-table': [1.22, 2.38], 'grand-piano': [1.5, 2], popcorn: [0.6, 0.52], 'fridge-cooler': [1.6, 0.87], 'retro-chair': [0.88, 0.9], 'bistro-table': [0.6, 0.6], 'bistro-chair': [0.34, 0.34], 'bar-stool': [0.34, 0.34], armchair: [0.8, 0.84], 'upright-cabinet': [0.68, 0.88], 'pinball-machine': [0.78, 1.4], 'claw-crane': [0.95, 1], 'pool-table': [2.25, 1.3], 'foosball-table': [1.47, 1.35], 'music-box': [0.86, 0.66], 'parlour-plant': [0.5, 0.5], 'floor-planter': [0.5, 0.5], 'pa-speaker': [0.5, 0.5], 'vending-machine': [0.9, 0.84], 'street-bench': [1.8, 0.54], 'ash-urn': [0.3, 0.3], 'planter-box': [1.67, 0.64] };

export type Group = 'hall' | 'games' | 'lounge' | 'street';
/** A piece of the built-in layout. Its id is made of its model and place, so it stays the same when the code above it changes. */
export interface BaseItem { id: string; group: Group; /** Cannot be taken away, only moved: every bar needs one. */ required?: boolean; model: string; x: number; z: number; yaw: number; y?: number; stage: number; tint?: Record<string, string>; table: boolean; /** Guests may sit on it. */ sit: boolean; locked: boolean }
export const BASE: BaseItem[] = [];
let group: Group = 'hall';
/** Things that other rules hang on (the bar, the loudspeakers) cannot be moved. */
const LOCKED = new Set(['bar-counter', 'back-shelf', 'pa-speaker']);
function addBase(stage: number, model: string, x: number, z: number, yaw: number, y: number | undefined, tint: Record<string, string> | undefined, table: boolean, sit = false): void {
  const stem = `${model}@${x.toFixed(2)},${z.toFixed(2)}`;
  const n = BASE.filter((b) => b.id === stem || b.id.startsWith(`${stem}#`)).length;
  BASE.push({ id: n ? `${stem}#${n}` : stem, group, model, x, z, yaw, y, stage, tint, table, sit, locked: group === 'street' || y !== undefined || LOCKED.has(model) });
}
function put(stage: number, model: string, x: number, z: number, yaw = 0, seats: unknown[] = [], tint?: Record<string, string>): void { addBase(stage, model, x, z, yaw, undefined, tint, false, seats.length > 0); }
const chair = (st: number, x: number, z: number, yaw: number) => put(st, 'bistro-chair', x, z, yaw, [[0, 0.02, 0.46]]);
function table(st: number, x: number, z: number): void { put(st, 'bistro-table', x, z); BASE.at(-1)!.table = true; }
function roundTable(st: number, x: number, z: number, chairs: number, turn = 0): void {
  table(st, x, z);
  for (let i = 0; i < chairs; i++) { const a = turn + (i / chairs) * PI * 2; chair(st, x + Math.sin(a) * 0.72, z + Math.cos(a) * 0.72, a + PI); }
}
const COGNAC = { cloth: '#a8623a', band: '#7d4527', back: '#975633', accent: '#e0b25a' }, GREEN = { cloth: '#3f7a66', band: '#2c5a4b', back: '#376b59', accent: '#e0b25a' };
const armchair = (st: number, x: number, z: number, yaw: number) => put(st, 'armchair', x, z, yaw, [[0, 0.06, 0.52]]);
const sofa = (st: number, x: number, z: number, yaw: number, tint = COGNAC) => put(st, 'lobby-sofa', x, z, yaw, [[-0.4, 0.06, 0.52], [0.4, 0.06, 0.52]], tint);
function lowTable(st: number, x: number, z: number, yaw: number, _spot: Point & { yaw: number }): void { put(st, 'lobby-table', x, z, yaw); BASE.at(-1)!.table = true; }
/** Sofa under the window, a low table and two armchairs on a carpet, with room to walk between all of them (at least 0.6 m: less than that closes the path). */
function nook(st: number, x: number, tint = COGNAC): void {
  put(st, 'carpet', x, 3.1, PI / 2);
  sofa(st, x, 4.5, PI, tint); lowTable(st, x, 3.1, 0, { x: x + 0.95, z: 3.1, yaw: -PI / 2 });
  for (const d of [-0.75, 0.75]) armchair(st, x + d, 1.75, 0);
}
function counter(st: number, x: number): void {
  put(st, 'bar-counter', x, -2.9);
  for (const d of [-1, 0, 1]) put(st, 'bar-stool', x + d, -2.22, PI, [[0, 0, 0.76]]);
}

// ---- always open ----
counter(0, 1.5); counter(0, -1.58);
for (const x of [2.2, -1.2]) put(0, 'back-shelf', x, -4.74);
nook(0, 1.6); nook(0, -1.7, GREEN); nook(0, -5);
roundTable(0, 0.9, -0.35, 3, 0.4); roundTable(0, -2, -0.35, 3, 1.4);
// Fireplace corner.
put(0, 'manor-fireplace', -5.2, -4.65); put(0, 'carpet-blue', -5.2, -2.5, PI / 2); armchair(0, -5.95, -1.9, PI - 0.3); armchair(0, -4.45, -1.9, PI + 0.3);
put(0, 'lobby-sofa-3', -6.5, 0, PI / 2, [[-0.75, 0.06, 0.52], [0, 0.06, 0.52], [0.75, 0.06, 0.52]], GREEN); put(0, 'mood-lamp', -6.6, -1.35);
put(0, 'parlour-plant', -6.5, -4.4); put(0, 'gumball-machine', 4.25, -4.65);
put(0, 'upright-cabinet', 6.48, -4.2, -PI / 2); put(0, 'upright-cabinet', 6.48, -3.3, -PI / 2); put(0, 'pinball-machine', 6.2, -2.3, -PI / 2);
put(0, 'music-box', 3.55, -4.62); put(0, 'hifi-stack', 6.65, -0.2, -PI / 2);
/** Loudspeakers all round the hall, along the windows one between every two sofas: what is playing on the music machine comes out of every one of them. */
export const SPEAKERS: (Point & { y: number })[] = [[6.5, -0.9, -PI / 2], [-6.65, -3.2, PI / 2], [-0.05, 4.7, PI], [-3.35, 4.7, PI], [-6.7, 4.7, PI]].map(([x, z, yaw]) => { put(0, 'pa-speaker', x, z, yaw); return { x, z, y: 1.1 }; });
/** Things that stand on something or hang on a wall take no floor. */
const on = (stage: number, model: string, x: number, y: number, z: number, yaw = 0) => addBase(stage, model, x, z, yaw, y, undefined, false);
// Each counter model carries a barrel of its own (x 0.11..0.49 and -2.97..-2.59 here): everything else stands clear of both and of each other.
on(0, 'espresso-machine', 1.95, COUNTER, -2.95, PI); on(0, 'soda-fountain', -2.1, COUNTER, -2.95, PI);
// The bar's back edge, between the stools: a till, bottles, a cocktail tray and champagne on ice.
on(0, 'pos-terminal', -0.3, COUNTER, -3.0, PI); on(0, 'bottle-row', 0.95, COUNTER, -3.08, PI); on(0, 'cocktail-tray', -0.85, COUNTER, -3.0, PI); on(0, 'champagne-bucket', -1.45, COUNTER, -3.05, PI);
/** The stage: a low platform along the right wall under the karaoke screen. The singer stands at its front edge. Everything standing on it, and everybody walking on it, is lifted by `h`. */
export const PODIUM = { x0: 4.15, x1: RIGHT, z0: -0.4, z1: 2.6, h: 0.3 };
export const podiumY = (x: number, z: number): number => (x >= PODIUM.x0 && x <= PODIUM.x1 && z >= PODIUM.z0 && z <= PODIUM.z1 ? PODIUM.h : 0);
// A mirror ball over the dance floor, lamps either side of the fireplace, a banner by the games.
on(0, 'mirror-ball', 3.6, WALL_H - 0.9, 0.9);
for (const x of [-6.35, -4.3]) on(0, 'globe-sconce-single', x, 1.75, -4.99);
on(0, 'poster-banner', 6.99, 1.45, -1.6, -PI / 2);
// ---- sections that open when it gets crowded ----
for (let s = 1; s <= MAX_STAGE; s++) {
  const c = -3.5 - BAY * s;
  counter(s, c + 0.3); put(s, 'back-shelf', c + 1.2, -4.74); put(s, 'back-shelf', c - 0.6, -4.74);
  nook(s, c + 1.6, s === 2 ? GREEN : COGNAC); nook(s, c - 1.6, s === 2 ? COGNAC : GREEN);
  put(s, 'floor-planter', c - 2.9, -4.4); on(s, 'framed-art', c - 2.3, 1.75, -4.95); on(s, s === 2 ? 'soda-fountain' : 'slush', c + 1.45, COUNTER, -2.95, PI);
  if (s < 3) put(s, 'fridge-cooler', c + 2.75, -4.5);
  if (s === 1) { put(s, 'pool-table', c + 0.9, 0.1); roundTable(s, c - 2.1, 0, 3); }
  if (s === 2) { put(s, 'foosball-table', c + 2, 0); put(s, 'air-hockey-table', c - 1, 0, PI / 2); }
  if (s === 3) { put(s, 'grand-piano', c - 1.6, -0.1, PI / 2); put(s, 'popcorn', c + 2.9, -4.6); roundTable(s, c + 1.5, 0, 3); for (const d of [-3.4, 3.2]) put(s, 'retro-chair', c + 0.55, d, -PI / 2, [[0, 0.08, 0.44]]); }
}
// ---- street ----
group = 'street';
export const PHARMACY_X = 10.26, ATM_X = 7.3;
/** The vending machine stands left of the ATM, past the door frame (which ends at 4.97), so the street wall's ads stay in view. */
export const VENDING_X = 5.6;
/** The pharmacist behind the counter: seen from the street through the shop window. */
export const PHARMACIST = { x: PHARMACY_X + 0.3, z: 1.75, yaw: 0 };
fixedSolid.push({ x: ATM_X, z: 5.45, w: 0.7, d: 0.5, stage: 0 });
// The far pavement, across the road: trees, the info pillar and the cafe tables stand in the way.
for (const x of [-14, -1, 13]) fixedSolid.push({ x, z: 15.5 + FAR, w: 0.5, d: 0.5, stage: 0 });
for (const x of [-11.1, 13.9]) fixedSolid.push({ x, z: 15.9 + FAR, w: 0.6, d: 1.9, stage: 0 });
fixedSolid.push({ x: -3.6, z: 15.6 + FAR, w: 1.2, d: 1.2, stage: 0 });
put(0, 'vending-machine', VENDING_X, 5.66); put(0, 'a-board', 3.3, 5.6); for (const b of BINS) put(0, 'ash-urn', b.x, b.z); put(0, 'street-bench', -2.6, 5.75); put(0, 'planter-box', -6.4, 5.75); put(0, 'flower-stand', -4.5, 5.75); put(0, 'bus-shelter', SHELTER[0], SHELTER[1]); put(0, 'street-bench', STOP_BENCH[0], STOP_BENCH[1], PI); put(0, 'planter-box', 0.6, 5.75);

// ---- park: a real one on the far side of the road, with houses behind it ----
/** Grass: centre x, centre z, width, depth. The kerb is at z = 14.75, the pavement slab ends at z = 24.7, and the houses stand behind it. */
export const PARK_PATCH = { x: 8.75, z: 19.65 + FAR, w: 8.5, d: 9.6 };
/** The lawn that opens the park towards the far bus stop, level with the first one and sharing its edge (x = 4.5). */
export const PARK_WEST = { x: 0.35, z: 19.65 + FAR, w: 8.3, d: 9.6 };
/** The cat's hole, at the back of the park, and how far it strolls from it each way. */
export const CAT_HOLE_POS = { x: 8.75, z: 23.0 + FAR };
export const CAT_ROAM = { x: 1.4, z: 0.8 };
/** The zoo shop behind the park, in the row of houses: its door is on the axis of the path, and its front is at z (the street side). It is 6 m wide, like the other shops. */
export const ZOO = { x: 8.75, z: 24.8 + FAR, w: 6.02 };
/** Benches either side of the path, turned towards it. */
const PARK_BENCH_AT: [number, number, number][] = [[7.5, 18.0 + FAR, PI / 2], [10.0, 18.0 + FAR, -PI / 2], [7.5, 21.0 + FAR, PI / 2], [10.0, 21.0 + FAR, -PI / 2], [-0.6, 18.0 + FAR, PI / 2], [2.0, 18.0 + FAR, -PI / 2], [-0.6, 21.0 + FAR, PI / 2], [2.0, 21.0 + FAR, -PI / 2]];
for (const [x, z, yaw] of PARK_BENCH_AT) put(0, 'street-bench', x, z, yaw);
for (const x of [6.4, 11.1, -1.9, 3.2]) put(0, 'ash-urn', x, 19.5 + FAR);
for (const x of [6.4, 11.1]) put(0, 'planter-box', x, 24.1 + FAR);
/** Trees and lamps of the park are built in the street scene; nobody walks through them. */
export const PARK_TREES: [number, number][] = ([[5.6, 17.2], [11.9, 17.2], [5.6, 23.4], [11.9, 23.4], [-2.9, 17.2], [-2.9, 23.4], [3.4, 23.4]] as const).map(([x, z]) => [x, z + FAR]);
export const PARK_LAMPS: [number, number][] = ([[5.2, 15.3], [12.3, 15.3], [-2.5, 15.3]] as const).map(([x, z]) => [x, z + FAR]);
for (const [x, z] of PARK_TREES) fixedSolid.push({ x, z, w: 0.5, d: 0.5, stage: 0 });
for (const [x, z] of PARK_LAMPS) fixedSolid.push({ x, z, w: 0.35, d: 0.35, stage: 0 });

/** Only players sit here, so guests keep to the hall. */
/** Trees on the bar's side of the road. The bus shelter spans x -13.3 to -8.7 and a crown reaches 2.5 m, so none stands closer than that. */
export const TREES_NEAR = [-22, -18.6, 13.6, 21];
/** Street furniture that is built in the street scene, not placed as a prop: trees, lamps, the info pillar, the cash machine and the cafe sets across the road. Nobody walks through them. */
for (const [x, z, w, d] of [...TREES_NEAR.map((x) => [x, 7.75, 0.5, 0.5] as [number, number, number, number]), [-14, 15.5 + FAR, 0.5, 0.5], [-1, 15.5 + FAR, 0.5, 0.5], [13, 15.5 + FAR, 0.5, 0.5], [-17, 8.1, 0.35, 0.35], [-4.4, 8.1, 0.35, 0.35], [8, 8.1, 0.35, 0.35], [19, 8.1, 0.35, 0.35], [-3.6, 15.6 + FAR, 0.55, 0.55], [ATM_X, 5.75, 0.85, 0.6], [-11.1, 15.9 + FAR, 1.0, 1.7], [13.9, 15.9 + FAR, 1.0, 1.7]]) fixedSolid.push({ x, z, w, d, stage: 0 });
for (const b of BUS_BOARDS) fixedSolid.push({ x: b.x, z: b.z, w: 1.1, d: 0.3, stage: 0 });
export const BENCH: Seat[] = [-0.5, 0.5].map((d) => ({ x: -2.6 + d, z: 5.78, yaw: 0, h: 0.46, kind: 'table', stage: 0 }));
/** Park benches: two seats each, spread along the bench. */
export const PARK_BENCHES: Seat[] = PARK_BENCH_AT.flatMap(([x, z, yaw]) => [-0.5, 0.5].map((d) => ({ x, z: z + d, yaw, h: 0.46, kind: 'table' as const, stage: 0 })));
/** Seats at the bus stops: the shelter's bench on the bar's side, the bench by the park across the road. Both face the road. */
export const STOP_SEATS: Seat[] = [...[-0.9, 0.9].map((d) => ({ x: SHELTER[0] + d, z: 7.0, yaw: 0, h: 0.46, kind: 'table' as const, stage: 0 })), ...[-0.5, 0.5].map((d) => ({ x: STOP_BENCH[0] + d, z: STOP_BENCH[1] - 0.03, yaw: PI, h: 0.46, kind: 'table' as const, stage: 0 }))];
/** Seats outside that only players use: the bus stops, cafe chairs across the road, and park benches. */
export const OUTSEATS: Seat[] = [...BENCH, ...PARK_BENCHES, ...STOP_SEATS, ...[-11.1, 13.9].flatMap((x) => [[15.25 + FAR, 0], [16.55 + FAR, Math.PI]].map(([z, yaw]) => ({ x, z, yaw, h: 0.46, kind: 'table' as const, stage: 0 })))];
export const STREET_ENDS: Point[] = [{ x: -12.4, z: 5.9 }, { x: 12.4, z: 7.1 }];
export const START_IN: Point = { x: 3.2, z: 1.9 };
export const START_OUT: Point = { x: 3.9, z: 7.6 };
export const KEEPER: Point = { x: 0, z: -3.8 };
export const keeperAt = (stage: number): Point => ({ x: -3.2 - BAY * stage, z: -3.8 });
export const DANCE: Point = { x: 3.6, z: 0.9 };
export const SING: Point & { yaw: number } = { x: 5.0, z: 1, yaw: -PI / 2 };
export const SMOKE: Point = { x: 2.2, z: 6.6 };
/** Karaoke screen on the right wall: x, y, z, width, height. */
export const SCREEN = [6.9, 2.35, 1, 2.7, 1.52] as const;

/** Windows of the street wall, per section: [from, to]. */
export const windowsOf = (stage: number): [number, number][] => (stage ? [[-3.5 - BAY * stage - 2.9, -3.5 - BAY * stage - 0.3], [-3.5 - BAY * stage + 0.3, -3.5 - BAY * stage + 2.9]] : [[-6.4, -3.6], [-3.1, -0.3], [0.2, 1.65]]);

/** Rooms behind the back wall, each with one doorway [from, to] in it: the scullery right behind the bar, and an unlit passage in the far corner. Listed from left to right, without overlaps. */
export interface Backroom { id: string; x0: number; x1: number; z: number; door: [number, number]; h: number }
export const BACKROOMS: Backroom[] = [{ id: 'games', x0: -13.2, x1: -1.9, z: -12.6, door: [-4.05, -2.75], h: 2.3 }, { id: 'scullery', x0: -1.6, x1: 3.2, z: -8.4, door: [-0.1, 1.1], h: 2.15 }, { id: 'passage', x0: 4.62, x1: 6.6, z: -9.4, door: [4.66, 5.9], h: 2.3 }];
/** Christmas fir trees indoors (only built when the Christmas theme is on): by the karaoke screen, at the open end of each added bay, and in the games room. */
export const XMAS_TREES: (Point & { stage: number })[] = [{ x: RIGHT - 0.6, z: 3.1, stage: 0 }, { x: -2.7, z: -11.8, stage: 0 }, ...[1, 2, 3].map((stage) => ({ x: leftEdge(stage) + 0.7, z: 4.2, stage }))];
/** Snow-covered street: flowers are gone (stand and planters), the nav and the plan follow what is drawn. */
const FLOWERS = new Set(['flower-stand', 'planter-box']);
/** Where somebody stands to wash glasses. */
export const SINKS: (Point & { yaw: number })[] = [0.7, 2.2].map((x) => ({ x, z: -7.35, yaw: PI }));
/** In front of the staff door, at the east end of the rear corridor, past the lounge. */
export const STAFF_DOOR: Point & { yaw: number } = { x: 11.95, z: -13.675, yaw: PI / 2 };
/** In front of the security room's door, in the corridor's back wall beside the staff door. Anybody may go in. */
export const SECURITY_DOOR: Point & { yaw: number } = { x: 11, z: -14.15, yaw: PI };
/** The WC at the dark end of the passage, where the staff door used to be: one doorway [from, to] in the passage's back wall. */
export const WC = { x0: 4.62, x1: 6.6, z0: -12.6, z1: -9.4, h: 2.2, door: [5.2, 6.3] as [number, number] };
/** The lounge's old television, on a stand against the south wall, facing the sofas. */
export const TV = { x: 9.6, z: -5.8 };
fixedSolid.push({ x: TV.x, z: TV.z, w: 1.4, d: 0.55, stage: 0 }, { x: 4.88, z: -10.6, w: 0.45, d: 0.7, stage: 0 }, { x: 5.2, z: -12.2, w: 0.55, d: 0.75, stage: 0 });
fixedSolid.push({ x: 1.45, z: -8.05, w: 3.36, d: 0.7, stage: 0 }, { x: -1.28, z: -6.9, w: 0.56, d: 1.9, stage: 0 }, { x: 6.08, z: -6.35, w: 1, d: 0.95, stage: 0 }, { x: 4.9, z: -9.05, w: 0.5, d: 0.45, stage: 0 });
/** The first bar is closed at its ends, from the counter back to the wall: a solid panel on the left (inside the games doorway's jamb) and,
 *  on the right, a half-door nobody is stopped by: it is the barman's way in and out. */
export const BAR_END = { x: -2.6, z0: -HALF_D, z1: -3.23 }, BAR_GATE = { x: 3.07, z0: -4.48, z1: -3.26 };
fixedSolid.push({ x: BAR_END.x, z: (BAR_END.z0 + BAR_END.z1) / 2, w: 0.08, d: BAR_END.z1 - BAR_END.z0, stage: 0 });
/** The games room: billiards and air hockey in the middle, machines along the far wall, sofas by the door. */
group = 'games';
for (const x of [-5.4, -8.6]) put(0, 'pool-table', x, -8.5);
put(0, 'air-hockey-table', -11.6, -8.5);
for (const x of [-9.6, -10.6]) put(0, 'pinball-machine', x, -11.8);
for (const x of [-6.9, -7.8]) put(0, 'upright-cabinet', x, -12.08);
put(0, 'claw-crane', -5.5, -12.02); put(0, 'gumball-machine', -4.5, -12.3); put(0, 'popcorn', -12.75, -12.25);
for (const x of [-6.2, -8.6]) sofa(0, x, -5.72, PI, GREEN);
sofa(0, -11.6, -5.72, PI); roundTable(0, -3, -11, 2, PI / 2);
/** The games room has a music machine of its own: it plays only in this room (see `roommusic`). */
put(0, 'music-box', -2.5, -12.2);
export const GAMES_PROPS: Prop[] = [];
/** The rear of the building: a service corridor behind all the rooms and a lounge at its east end. With the games room and the passage they close a loop, so the whole back of the bar can be walked round. */
export const BACK_Z = -22.6;
/** The stair hall behind the corridor's back wall: both ways, up and down, wind round their axes on its two sides, facing each other across the doorway. */
export const STAIR_HALL = { x0: -6.5, x1: 6.5, z0: -22.2, door: [-1.7, 1.7] as [number, number], wallZ: -14.75 };
export const LOOP = {
  /** Wall between the rooms and the corridor, at the back of the games room. */
  wallZ: -12.6,
  corridor: { x0: -13.2, x1: 12.6, z0: -14.7, z1: -12.65 },
  lounge: { id: 'lounge', x0: 6.6, x1: 12.6, z0: -12.6, z1: -5.5, h: 2.9 },
  /** Doorways (1.1 m, less closes the path): games room → corridor, corridor → lounge, passage → lounge (a gap in z along x = 6.6). */
  gamesBack: [-12.1, -11.0] as [number, number],
  loungeBack: [9.0, 10.1] as [number, number],
  passageSide: [-8.4, -7.3] as [number, number],
};
const LOUNGE = LOOP.lounge;
group = 'lounge';
for (const x of [8.3, 10.9]) put(0, 'lobby-sofa', x, -11.9, 0);
put(0, 'lobby-sofa-3', 11.55, -8.4, -PI / 2); put(0, 'lobby-table', 10.0, -8.4, PI / 2); put(0, 'armchair', 8.6, -9.2, PI / 2); put(0, 'armchair', 8.6, -7.4, PI / 2);
put(0, 'parlour-plant', 7.1, -5.95); put(0, 'parlour-plant', 12.1, -5.95); put(0, 'torchiere-lamp', 7.1, -11.9); put(0, 'carpet', 9.6, -8.4, PI / 2);
export const LOUNGE_PROPS: Prop[] = [];
/** The bar hall seen as walls for walking: thin boxes, doorways left open. */
/** The stairs fill the corridor's width, so its south wall steps back into a bay in front of them (under the stairwell of the floors above).
 *  The two flights themselves are in `flights`; they run on north through openings in the corridor's back wall. */
export const STAIR_BAY = { x0: -1.8, x1: 1.8, z1: -10.0 };
const STAIR_BLOCKS: Rect[] = FLIGHTS.filter((f) => f.floor === 'ground').flatMap((f) => flightSolid(f, BACK_Z));
function walls(x0: number): Rect[] {
  const W = 0.12, hz = (a: number, b: number, z: number, d = W): Rect => ({ x: (a + b) / 2, z, w: b - a, d }), vz = (z0: number, z1: number, x: number): Rect => ({ x, z: (z0 + z1) / 2, w: W, d: z1 - z0 });
  const gap = (a: number, b: number, z: number, [g0, g1]: [number, number]) => [hz(a, g0, z), hz(g1, b, z)];
  const out: Rect[] = [];
  // The hall's back wall, with a doorway for each room.
  let from = x0;
  for (const r of BACKROOMS) { out.push(hz(from, r.door[0], -5.05, 0.3)); from = r.door[1]; }
  out.push(hz(from, 13, -5.05, 0.3));
  for (const r of BACKROOMS) {
    out.push(vz(r.z, -5.2, r.x0), ...(r.id === 'games' ? [] : r.id === 'passage' ? gap(r.x0, r.x1, r.z, WC.door) : [hz(r.x0, r.x1, r.z)]));
    // The passage opens east into the lounge; the games room opens at its back into the corridor.
    if (r.id === 'passage') out.push(vz(r.z, LOOP.passageSide[0], r.x1), vz(LOOP.passageSide[1], -5.2, r.x1)); else out.push(vz(r.z, -5.2, r.x1));
  }
  out.push(...gap(BACKROOMS[0].x0, BACKROOMS[0].x1, BACKROOMS[0].z, LOOP.gamesBack), vz(WC.z0, WC.z1, WC.x0));
  // The lounge and the corridor behind everything.
  out.push(vz(LOUNGE.z0, BACKROOMS[2].z, LOUNGE.x0), hz(LOUNGE.x0, LOUNGE.x1, -5.5), vz(LOUNGE.z0, -5.5, LOUNGE.x1), ...gap(LOUNGE.x0, LOUNGE.x1, LOUNGE.z0, LOOP.loungeBack), hz(-1.9, LOUNGE.x0, LOOP.wallZ), vz(LOOP.corridor.z0, LOOP.corridor.z1, LOOP.corridor.x0));
  // The stair hall: the corridor's back wall with one wide doorway, and the hall's three walls, with solid ground either side of it.
  const H = STAIR_HALL, hw = (a: number, b: number): Rect => ({ x: (a + b) / 2, z: H.wallZ, w: b - a, d: 0.12 });
  out.push(hw(x0, H.door[0]), hw(H.door[1], 13), { x: H.x0, z: (H.z0 + H.wallZ) / 2, w: 0.12, d: H.wallZ - H.z0 }, { x: H.x1, z: (H.z0 + H.wallZ) / 2, w: 0.12, d: H.wallZ - H.z0 }, { x: 0, z: H.z0, w: H.x1 - H.x0, d: 0.12 },
    { x: (x0 + H.x0) / 2, z: (BACK_Z + H.wallZ) / 2, w: H.x0 - x0, d: H.wallZ - BACK_Z }, { x: (13 + H.x1) / 2, z: (BACK_Z + H.wallZ) / 2, w: 13 - H.x1, d: H.wallZ - BACK_Z }, { x: 0, z: (BACK_Z + H.z0) / 2, w: H.x1 - H.x0, d: H.z0 - BACK_Z });
  return out;
}
/** The walls of the hall and the rooms behind it, as thin boxes, for the plan editor. */
export const wallRects = (): Rect[] => walls(leftEdge(MAX_STAGE));
/** The far end of the walkable street: the back of the park. */
const PARK_END_Z = 24.4 + FAR;
/** A grid costs about 13 ms to build and is never changed afterwards, and `avoid` asks for one every frame per person: build once per stage, and again only when the plan or the theme changes. */
const navs = new Map<string, NavGrid>();
export function createNav(stage = 0): NavGrid {
  const key = `${stage}${THEME.christmas}`; let nav = navs.get(key);
  if (!nav) navs.set(key, nav = buildNav(stage));
  return nav;
}
function buildNav(stage: number): NavGrid {
  const l = leftEdge(stage), x0 = Math.min(l, -13), wall = (a: number, b: number): Rect => ({ x: (a + b) / 2, z: 5.1, w: b - a, d: 0.2 });
  return new NavGrid(x0, 13, BACK_Z, PARK_END_Z, [...walls(x0), ...STAIR_BLOCKS,
    // The cafés and houses along the far side, up to where the park begins.
    { x: (x0 - 3.8) / 2, z: 21 + FAR, w: -3.8 - x0, d: 6.8 },
    ...fixedSolid.filter((r) => r.stage <= stage), ...propSolid.filter((r) => r.stage <= stage), ...(THEME.christmas ? XMAS_TREES.filter((t) => t.stage <= stage).map((t) => ({ x: t.x, z: t.z, w: 0.7, d: 0.7 })) : []), wall(x0, DOOR_X - 0.62), wall(DOOR_X + 0.62, 13),
    { x: 10.1, z: 0, w: 6.2, d: 10.4 }, ...(l > x0 ? [{ x: (l + x0) / 2, z: 0, w: l - x0, d: 10 }] : []),
  ]);
}

/** The two stops for shared vehicles: by the kerb left of the bar's door, and straight across the road, in front of the cafés. `post` carries the sign. */
export const BIKE_STOPS: { at: (Point & { yaw: number })[]; post: Point }[] = [
  { at: [0, 1, 2, 3].map((i) => ({ x: -2.1 + i, z: 7.3, yaw: 0 })), post: { x: -3, z: 7.9 } },
  { at: [0, 1, 2, 3].map((i) => ({ x: -8.9 + i, z: 15.6 + FAR, yaw: PI })), post: { x: -9.8, z: 16.2 + FAR } },
];
for (const { post } of BIKE_STOPS) fixedSolid.push({ x: post.x, z: post.z, w: 0.12, d: 0.12, stage: 0 });
/** Vehicles everybody shares, and where they stand in an empty street. What each one is: src/scene/vehicles.ts. */
export interface BikeState { id: number; x: number; z: number; yaw: number; by: string | null }
export const BIKES: (Point & { yaw: number })[] = BIKE_STOPS.flatMap((s) => s.at);
/** Nobody rides closer to the bar's wall than this, so nobody rides in. */
export const RIDE_Z = 5.7;
/** Where a rider comes back from the city: the spot they broke out from, a few steps back from the wall and turned round, in the middle of the pavement where no tree or bench is in the way. */
export function outOfCity(nav: NavGrid, from: Point & { yaw: number }): Point & { yaw: number } {
  const x = from.x - Math.sin(from.yaw) * 3, z = from.z - Math.cos(from.yaw) * 3, p = parkAt(nav, { x, z: z < ROAD.mid ? 7 : Math.max(z, 16.5 + FAR) });
  return { x: p.x, z: p.z, yaw: Math.atan2(-Math.sin(from.yaw), -Math.cos(from.yaw)) };
}
/** Where a bicycle ends up when somebody leaves it here: never on the road, inside a wall or indoors. */
export function parkAt(nav: NavGrid, p: Point): Point {
  const z = Math.max(p.z, RIDE_Z), to = { x: p.x, z: z > ROAD.z0 - 0.2 && z < ROAD.z1 + 0.2 ? (z < ROAD.mid ? 7.9 : 15.2 + FAR) : z };
  return nav.isFree(to.x, to.z) ? to : (nav.path(to, to).at(-1) ?? to);
}

/** The consumer corner: a small deck with a tilted screen, in the front-right corner where the DJ booth used to be. It faces the room: x, y (of the screen), z, width, height, yaw. */
export const BOARD = [6.15, 1.0, 4.3, 0.9, 0.56, -PI / 2] as const;
fixedSolid.push({ x: BOARD[0], z: BOARD[2], w: 0.5, d: 1.0, stage: 0 });

export interface Station { id: string; title: string; outside?: boolean; stage: number; spot: Point & { yaw: number }; box: [number, number, number, number, number, number]; actions: [string, string][] }
const machine = (id: string, title: string, z: number): Station => ({ id, title, stage: 0, spot: { x: 5.65, z, yaw: PI / 2 }, box: [6.4, 0.9, z, 0.9, 1.8, 0.75], actions: [[id, 'Грати']] });
const games = (id: string, act: string, title: string, stage: number, x: number, z: number, dx: number, dz: number, w: number, d: number, h = 0.9): Station => ({ id, title, stage, spot: { x: x + dx, z: z + dz, yaw: dx ? (dx > 0 ? -PI / 2 : PI / 2) : PI }, box: [x, h / 2, z, w, h, d], actions: [[act, 'Грати']] });
export const STATIONS: Station[] = [
  games('pool1', 'pool', 'Більярд', 0, -5.4, -8.5, 0, 1.05, 2.3, 1.35), games('pool2', 'pool', 'Більярд', 0, -8.6, -8.5, 0, 1.05, 2.3, 1.35), games('hockey1', 'hockey', 'Аерохокей', 0, -11.6, -8.5, 0, 1.55, 1.25, 2.4),
  games('pinball1', 'pinball', 'Пінбол', 0, -9.6, -11.8, 0, 1.05, 0.8, 1.4, 1.9), games('pinball2', 'pinball', 'Пінбол', 0, -10.6, -11.8, 0, 1.05, 0.8, 1.4, 1.9),
  games('catch1', 'catch', 'Автомат «Вишнепад»', 0, -6.9, -12.08, 0, 0.8, 0.75, 0.9, 1.8), games('snake1', 'snake', 'Автомат «Змійка»', 0, -7.8, -12.08, 0, 0.8, 0.75, 0.9, 1.8),
  games('pool3', 'pool', 'Більярд', 1, -9.6, 0.1, 0, 1.05, 2.3, 1.35), games('hockey2', 'hockey', 'Аерохокей', 2, -18.5, 0, -1.55, 0, 2.4, 1.25),
  ...[0, ...Array.from({ length: MAX_STAGE }, (_, i) => i + 1)].map((s): Station => { const x = s ? -3.2 - BAY * s : 0; return { id: `bar${s}`, title: 'Барна стійка', stage: s, spot: { x: s ? x + 1.85 : 3.45, z: -2.2, yaw: PI }, box: [x, 0.55, -2.9, s ? 3.1 : 6.2, 1.1, 0.8], actions: s ? [['order', 'Замовити коктейль'], ['water', 'Пити воду']] : [['order', 'Замовити коктейль'], ['work', 'Стати за стійку'], ['wash', 'Помити посуд'], ['till', 'Каса бару'], ['water', 'Пити воду']] }; }),
  ...SINKS.map((spot, i): Station => ({ id: `sink${i}`, title: 'Мийка', stage: 0, spot, box: [spot.x, 0.8, -8.05, 1.4, 1.6, 0.75], actions: [['wash', 'Помити склянки'], ['till', 'Каса бару']] })),
  { id: 'karaoke', title: 'Караоке', stage: 0, spot: SING, box: [6.6, 1.6, 1, 0.7, 3, 2.9], actions: [['karaoke', 'Співати'], ['dance', 'Танцювати']] },
  machine('catch', 'Автомат «Вишнепад»', -4.2), machine('snake', 'Автомат «Змійка»', -3.3), { ...machine('pinball', 'Пінбол', -2.3), spot: { x: 5.1, z: -2.3, yaw: PI / 2 }, box: [6.2, 0.9, -2.3, 1.4, 1.9, 0.8] },
  { id: 'staff', title: 'Службовий вхід', stage: 0, spot: STAFF_DOOR, box: [12.5, 1.2, STAFF_DOOR.z, 0.3, 2.4, 1.2], actions: [['staff', 'Ввести код']] },
  { id: 'security', title: 'Кімната охорони', stage: 0, spot: SECURITY_DOOR, box: [SECURITY_DOOR.x, 1.2, -14.65, 1.2, 2.4, 0.3], actions: [['security', 'Увійти']] },
  { id: 'wc', title: 'Умивальник', stage: 0, spot: { x: 5.5, z: -10.6, yaw: -PI / 2 }, box: [4.78, 1.3, -10.6, 0.35, 1.6, 0.8], actions: [['handwash', 'Помити руки'], ['looks', 'Поправити образ']] },
  { id: 'tv', title: 'Телевізор', stage: 0, spot: { x: TV.x, z: -6.65, yaw: 0 }, box: [TV.x, 1, TV.z, 1.4, 1.6, 0.55], actions: [['tv', 'Дивитися']] },
  { id: 'music2', title: 'Музичний автомат ігрової', stage: 0, spot: { x: -2.5, z: -11.43, yaw: PI }, box: [-2.5, 0.8, -12.2, 0.9, 1.6, 0.7], actions: [['roommusic', 'Музика в ігровій']] },
  { id: 'music', title: 'Музичний автомат', stage: 0, spot: { x: 3.55, z: -3.85, yaw: PI }, box: [3.55, 0.8, -4.62, 0.9, 1.6, 0.7], actions: [['music', 'Музика'], ['dance', 'Танцювати']] },
  { id: 'plan', title: 'Куточок споживача', stage: 0, spot: { x: BOARD[0] - 0.95, z: BOARD[2], yaw: PI / 2 }, box: [BOARD[0], 0.55, BOARD[2], 0.6, 1.1, 1.1], actions: [['plan', 'План і правила']] },
  { id: 'vending', title: 'Автомат', outside: true, stage: 0, spot: { x: VENDING_X, z: 6.5, yaw: PI }, box: [VENDING_X, 0.95, 5.66, 0.9, 1.9, 0.84], actions: [['shop', 'Купити щось']] },
  { id: 'pharmacy', title: 'Аптека', outside: true, stage: 0, spot: { x: PHARMACY_X, z: 6.4, yaw: PI }, box: [PHARMACY_X, 1.9, 5.55, 5.2, 3.8, 0.8], actions: [['medicine', 'Купити ліки']] },
  { id: 'zoo', title: 'Зоомагазин', outside: true, stage: 0, spot: { x: ZOO.x, z: 23.9 + FAR, yaw: 0 }, box: [ZOO.x, 1.3, ZOO.z + 0.1, 3.4, 2.6, 0.5], actions: [['petfood', 'Купити корм']] },
  { id: 'atm', title: 'ПублічнийБанк', outside: true, stage: 0, spot: { x: ATM_X, z: 6.25, yaw: PI }, box: [ATM_X, 0.95, 5.5, 0.7, 1.9, 0.6], actions: [['atm', 'Поповнити гаманець']] },
  { id: 'bench', title: 'Лавка', outside: true, stage: 0, spot: { x: -2.6, z: 6.4, yaw: 0 }, box: [-2.6, 0.45, 5.75, 1.8, 0.9, 0.6], actions: [['sit', 'Сісти']] },
  // The timetable boards: read from the pavement side of the near one and from the park side of the far one (both are double-sided).
  ...BUS_BOARDS.map((b, i): Station => ({ id: `timetable${i}`, title: 'Розклад автобусів', outside: true, stage: 0, spot: { x: b.x, z: b.z + 0.7, yaw: PI }, box: [b.x, 1.3, b.z, 1.1, 2.4, 0.25], actions: [[`timetable${i}`, 'Глянути розклад']] })),
  { id: 'smoke', title: 'Місце для куріння', outside: true, stage: 0, spot: { ...SMOKE, yaw: 0.5 }, box: [2.4, 0.4, 5.7, 0.5, 0.8, 0.5], actions: [['smoke', 'Покурити']] },
];

// ---- the plan the admin edits ----
export interface PlanItem extends BaseItem { /** True for the built-in ones, false for those the admin added. */ base: boolean }
export interface Zone { group: Exclude<Group, 'street'>; x0: number; x1: number; z0: number; z1: number }
const PAD = 0.25;
/** Where furniture may stand: the hall, the games room and the lounge. The kitchen, the passage and the street are fixed. */
export const ZONES: Zone[] = [
  { group: 'hall', x0: leftEdge(MAX_STAGE) + PAD, x1: RIGHT - PAD, z0: -HALF_D + PAD, z1: HALF_D - PAD },
  { group: 'games', x0: BACKROOMS[0].x0 + PAD, x1: BACKROOMS[0].x1 - PAD, z0: BACKROOMS[0].z + PAD, z1: -5.55 },
  { group: 'lounge', x0: LOOP.lounge.x0 + 0.3, x1: LOOP.lounge.x1 - PAD, z0: LOOP.lounge.z0 + PAD, z1: LOOP.lounge.z1 - PAD },
];
export const zoneOf = (x: number, z: number): Zone | null => ZONES.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) ?? null;
/** The hall section a place belongs to: a section is open only when it is crowded. */
export const stageAt = (x: number): number => { for (let s = 0; s < MAX_STAGE; s++) if (x >= leftEdge(s)) return s; return MAX_STAGE; };

/** A doorway that may hold a door: the wall it is in runs along `axis`, at `at` on the other axis, from `from` to `to`. */
export interface Doorway { id: string; label: string; axis: 'x' | 'z'; at: number; from: number; to: number; h: number }
const DOOR_LABELS: Record<string, string> = { games: 'Хол → ігрова кімната', scullery: 'Хол → підсобка за баром', passage: 'Хол → темний коридор' };
export const DOORWAYS: Doorway[] = [
  ...BACKROOMS.map((r): Doorway => ({ id: r.id, label: DOOR_LABELS[r.id] ?? r.id, axis: 'x', at: -HALF_D, from: r.door[0], to: r.door[1], h: r.h })),
  { id: 'gamesBack', label: 'Ігрова → службовий коридор', axis: 'x', at: LOOP.wallZ, from: LOOP.gamesBack[0], to: LOOP.gamesBack[1], h: 2.3 },
  { id: 'loungeBack', label: 'Службовий коридор → лаунж', axis: 'x', at: LOOP.wallZ, from: LOOP.loungeBack[0], to: LOOP.loungeBack[1], h: 2.3 },
  { id: 'wc', label: 'Темний коридор → вбиральня', axis: 'x', at: WC.z1, from: WC.door[0], to: WC.door[1], h: WC.h },
  { id: 'passageSide', label: 'Темний коридор → лаунж', axis: 'z', at: LOOP.lounge.x0, from: LOOP.passageSide[0], to: LOOP.passageSide[1], h: 2.3 },
];

/** The door each doorway gets until the plan says otherwise: glass into the games room so the lights show, frosted glass for the scullery, dark oak into the dark passage and the lounge. */
export const DEFAULT_DOORS: Record<string, DoorMaterial> = { games: 'glass', scullery: 'frosted', passage: 'oak', gamesBack: 'glass', loungeBack: 'oak', wc: 'wood', passageSide: 'wood' };

let currentPlan: PlanConfig = EMPTY_PLAN;
export const currentPlanConfig = (): PlanConfig => currentPlan;
for (const b of BASE) if (b.model === 'music-box') b.required = true;
const baseById = new Map(BASE.map((b) => [b.id, b]));

/** Every piece of furniture with the edits applied. */
export function planItems(cfg: PlanConfig = currentPlan): PlanItem[] {
  const gone = new Set(cfg.removed), out: PlanItem[] = [];
  for (const b of BASE) {
    if (gone.has(b.id)) continue;
    const m = cfg.moved[b.id], sw = cfg.swapped[b.id], x = m?.x ?? b.x;
    out.push({ ...b, model: sw ?? b.model, x, z: m?.z ?? b.z, yaw: m?.yaw ?? b.yaw, stage: b.group === 'hall' && m ? stageAt(x) : b.stage, table: sw ? TABLE_MODELS.has(sw) : b.table, sit: sw ? b.sit && !!SEATS_OF[sw] : b.sit, base: true });
  }
  for (const a of cfg.added) {
    const zone = zoneOf(a.x, a.z), where: Group = zone?.group ?? 'hall';
    out.push({ id: a.id, group: where, model: a.model, x: a.x, z: a.z, yaw: a.yaw, y: CATALOG_BY_MODEL.get(a.model)?.y, stage: where === 'hall' ? stageAt(a.x) : 0, table: TABLE_MODELS.has(a.model), sit: true, locked: false, base: false });
  }
  return out;
}

/** Stations that belong to a machine: when the machine moves, the place where people stand and the click box move with it. */
const MACHINES = new Set(['pool-table', 'air-hockey-table', 'pinball-machine', 'upright-cabinet', 'music-box']);
interface Anchor { station: Station; id: string; at: Point & { yaw: number }; spot: Station['spot']; box: Station['box']; stage: number }
const ANCHORS: Anchor[] = [];
for (const st of STATIONS) {
  if (st.outside || /^(table|sink|bar)/.test(st.id) || ['karaoke', 'staff', 'security', 'wc', 'tv', 'plan'].includes(st.id)) continue;
  let best: BaseItem | undefined, gap = 0.3;
  for (const b of BASE) { const d = Math.hypot(b.x - st.box[0], b.z - st.box[2]); if (!b.locked && MACHINES.has(b.model) && d < gap) { best = b; gap = d; } }
  if (best) ANCHORS.push({ station: st, id: best.id, at: { x: best.x, z: best.z, yaw: best.yaw }, spot: st.spot, box: st.box, stage: st.stage });
}

function rebuild(items: PlanItem[]): void {
  navs.clear();
  for (const list of [PROPS, SEATS, TABLES, propSolid, GAMES_PROPS, LOUNGE_PROPS] as unknown[][]) list.length = 0;
  for (let i = STATIONS.length - 1; i >= 0; i--) if (/^(table|piano)\d+$/.test(STATIONS[i].id)) STATIONS.splice(i, 1);
  for (const it of items) {
    if (THEME.christmas && it.z > HALF_D && FLOWERS.has(it.model)) continue;
    const lift = it.stage === 0 && it.group === 'hall' ? podiumY(it.x, it.z) : 0, y = it.y !== undefined ? it.y + lift : lift || undefined;
    const prop: Prop = { model: it.model, x: it.x, z: it.z, yaw: it.yaw, stage: it.stage, ...(it.tint ? { tint: it.tint } : {}), ...(y !== undefined ? { y } : {}) };
    (it.group === 'games' ? GAMES_PROPS : it.group === 'lounge' ? LOUNGE_PROPS : PROPS).push(prop);
    if (it.y !== undefined) continue;
    const dims = SIZE[it.model] ?? (it.model.startsWith('carpet') ? undefined : CATALOG_BY_MODEL.get(it.model)?.size), c = Math.cos(it.yaw), n = Math.sin(it.yaw);
    if (dims) propSolid.push({ x: it.x, z: it.z, w: Math.abs(dims[0] * c) + Math.abs(dims[1] * n), d: Math.abs(dims[0] * n) + Math.abs(dims[1] * c), stage: it.stage });
    if (it.sit) for (const [a, b, h] of SEATS_OF[it.model] ?? []) SEATS.push({ x: it.x + a * c + b * n, z: it.z - a * n + b * c, yaw: it.yaw, h, kind: h > 0.6 ? 'bar' : 'table', stage: it.stage });
    if (it.table) TABLES.push(it.model === 'lobby-table' ? { x: it.x, z: it.z, stage: it.stage, spot: { x: it.x + 0.95 * c, z: it.z - 0.95 * n, yaw: it.yaw - PI / 2 } } : { x: it.x, z: it.z, stage: it.stage });
  }
  TABLES.forEach((t, i) => STATIONS.push({ id: `table${i}`, title: 'Столик', stage: t.stage, spot: t.spot ?? { x: t.x, z: t.z - 0.75, yaw: 0 }, box: [t.x, 0.4, t.z, 0.65, 0.8, 0.65], actions: [['sit', 'Сісти'], ['tablegames', 'Ігри']] }));
  // Every grand piano can be played from the bench in front of its keys (the keys are on the model's front, +z).
  items.filter((it) => it.model === 'grand-piano' && it.y === undefined).forEach((it, i) => {
    const c = Math.cos(it.yaw), n = Math.sin(it.yaw);
    STATIONS.push({ id: `piano${i}`, title: 'Рояль', stage: it.stage, spot: { x: it.x + 1.55 * n, z: it.z + 1.55 * c, yaw: it.yaw + PI }, box: [it.x, 0.65, it.z, Math.abs(1.5 * c) + Math.abs(2 * n), 1.3, Math.abs(1.5 * n) + Math.abs(2 * c)], actions: [['piano', 'Грати на роялі']] });
  });
  const byId = new Map(items.map((i) => [i.id, i]));
  for (const a of ANCHORS) {
    const it = byId.get(a.id);
    if (!it) { a.station.stage = 99; continue; }
    const dy = it.yaw - a.at.yaw, c = Math.cos(dy), n = Math.sin(dy), rot = (dx: number, dz: number): [number, number] => [dx * c + dz * n, -dx * n + dz * c];
    const [sx, sz] = rot(a.spot.x - a.at.x, a.spot.z - a.at.z), [bx, bz] = rot(a.box[0] - a.at.x, a.box[2] - a.at.z), w = a.box[3], d = a.box[5];
    a.station.spot = { x: it.x + sx, z: it.z + sz, yaw: a.spot.yaw + dy };
    a.station.box = [it.x + bx, a.box[1], it.z + bz, Math.abs(w * c) + Math.abs(d * n), a.box[4], Math.abs(w * n) + Math.abs(d * c)];
    a.station.stage = it.group === 'hall' ? it.stage : a.stage;
  }
}

/** Makes the layout the one in `cfg`: seats, tables, stations and floor space all follow. Call before the scene is built. */
export function applyPlan(cfg: PlanConfig): void { currentPlan = cfg; rebuild(planItems(cfg)); }
applyPlan(EMPTY_PLAN);

export interface PlanCheck { problems: string[]; blocked: Point[]; outside: string[] }
/** Looks at the plan now applied: is everything inside the rooms, and can a guest still walk to every seat and machine? */
export function checkPlan(): PlanCheck {
  const outside = planItems().filter((i) => !i.locked && i.group !== 'street' && !zoneOf(i.x, i.z)).map((i) => i.id), blocked: Point[] = [], seen = new Set<string>();
  for (let stage = 0; stage <= MAX_STAGE; stage++) {
    const nav = createNav(stage), open = <T extends { stage: number }>(a: T[]) => a.filter((x) => x.stage <= stage);
    for (const p of [...open(SEATS), ...open(STATIONS).map((s) => s.spot), KEEPER, SMOKE, SING, START_IN, ...(stage ? [keeperAt(stage)] : [])]) {
      const key = `${p.x.toFixed(2)},${p.z.toFixed(2)}`;
      if (seen.has(key)) continue;
      const end = nav.path(STREET_ENDS[0], p).at(-1);
      if (!end || Math.hypot(end.x - p.x, end.z - p.z) >= 1.15) { seen.add(key); blocked.push({ x: p.x, z: p.z }); }
    }
  }
  const problems: string[] = [];
  if (outside.length) problems.push(`${outside.length} предм. стоять поза кімнатами`);
  if (blocked.length) problems.push(`До ${blocked.length} місць чи автоматів не можна дійти: звільніть прохід`);
  return { problems, blocked, outside };
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, lim = 40): number => { if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > lim) throw new Error('bad_plan'); return Math.round(v * 1000) / 1000; };
const pose = (v: unknown): { x: number; z: number; yaw: number } => {
  if (!isRecord(v)) throw new Error('bad_plan');
  return { x: num(v.x), z: num(v.z), yaw: num(((num(v.yaw, 100) + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI, 4) };
};
/** Checks a plan that came from the network or the database. Throws 'bad_plan'. */
export function sanitizePlan(value: unknown): PlanConfig {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.removed) || !isRecord(value.moved) || !isRecord(value.swapped) || !Array.isArray(value.added) || !isRecord(value.doors)) throw new Error('bad_plan');
  const editable = (id: unknown): BaseItem => { const b = typeof id === 'string' ? baseById.get(id) : undefined; if (!b || b.locked) throw new Error('bad_plan'); return b; };
  if (value.removed.length > 400 || Object.keys(value.moved).length > 400 || value.added.length > 200) throw new Error('bad_plan');
  const removed = [...new Set(value.removed.map((id) => editable(id)).filter((b) => !b.required).map((b) => b.id))], moved: PlanConfig['moved'] = {}, swapped: PlanConfig['swapped'] = {}, doors: PlanConfig['doors'] = {};
  for (const [id, p] of Object.entries(value.moved)) { editable(id); moved[id] = pose(p); }
  for (const [id, model] of Object.entries(value.swapped)) { const b = editable(id); if (typeof model !== 'string' || !CATALOG_BY_MODEL.has(model) || !sameKind(b.model, model)) throw new Error('bad_plan'); if (model !== b.model && !b.required) swapped[id] = model; }
  const ids = new Set<string>(), added = value.added.map((a): PlanConfig['added'][number] => {
    if (!isRecord(a) || typeof a.id !== 'string' || !/^n[0-9a-z]{1,8}$/.test(a.id) || ids.has(a.id) || typeof a.model !== 'string' || !CATALOG_BY_MODEL.has(a.model)) throw new Error('bad_plan');
    ids.add(a.id); return { id: a.id, model: a.model, ...pose(a) };
  });
  for (const [id, m] of Object.entries(value.doors)) {
    if (!DOORWAYS.some((d) => d.id === id) || !DOOR_MATERIALS.includes(m as DoorMaterial)) throw new Error('bad_plan');
    if (m !== 'open') doors[id] = m as DoorMaterial;
  }
  return { version: 1, removed, moved, swapped, added, doors };
}

/**
 * Ad places: x, y, z, yaw (the way the face looks), width, height. Place 5 is the karaoke screen between songs; place 6 hangs on the sliding wall.
 * `also`: the same ad on more faces of the same object (x, y, z, yaw). `wrap`: radius of a column that the ad curves round (the face sits on its side, `also` on others).
 * `street` places belong to the street, not the hall, and carry no frame of their own: the shelter's poster box and the pillar's panel are the frame.
 */
export interface AdSlot { id: number; name: string; at: [number, number, number, number, number, number]; also?: [number, number, number, number][]; wrap?: number; street?: true }
export const AD_SLOTS: AdSlot[] = [
  { id: 1, name: 'Біля музичного автомата', at: [3.85, 2.55, -4.9, 0, 1.45, 0.95] },
  { id: 2, name: 'Біля ігрових автоматів', at: [6.9, 2.75, -3.2, -PI / 2, 1.7, 1.05] },
  { id: 3, name: 'Біля входу', at: [6.9, 2.3, 4, -PI / 2, 1.1, 1.5] },
  { id: 4, name: 'На фасаді, біля дверей', at: [3.36, 1.75, 5.3, 0, 0.62, 0.95] },
  { id: 5, name: 'Екран над сценою', at: [SCREEN[0], SCREEN[1], SCREEN[2], -PI / 2, SCREEN[3], SCREEN[4]] },
  { id: 6, name: 'Розсувна стіна', at: [0.12, 2.3, 0.6, PI / 2, 2.2, 1.3] },
  // The poster box at the street end of the shelter: its outer face looks along the pavement, its inner face at those who wait.
  { id: 7, name: 'Автобусна зупинка', at: [SHELTER[0] + 2.335, 1.25, SHELTER[1], PI / 2, 1.2, 1.7], also: [[SHELTER[0] + 2.165, 1.25, SHELTER[1], -PI / 2]], street: true },
  // The pillar's panel runs round it from 0.55 to 2.45 m: one sector faces the bar, one the park.
  { id: 8, name: 'Інформаційна тумба', at: [PILLAR[0], 1.5, PILLAR[1], 0, 1.5, 1.8], also: [[PILLAR[0], 1.5, PILLAR[1], PI]], wrap: 0.612, street: true },
];
