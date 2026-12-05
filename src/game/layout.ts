import { NavGrid, type Point, type Rect } from './logic';

/** The hall runs along x. Its right end (x = 7) is fixed; new sections open to the left, 7 m at a time. The street is at z > 5. */
export const RIGHT = 7, HALF_D = 5, BAY = 7, MAX_STAGE = 3, DOOR_X = 4.3, WALL_H = 3.6;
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
const solid: (Rect & { stage: number })[] = [];
const PI = Math.PI;
/** Height of the bar top. */
const COUNTER = 1.06;
/** Ground size of each model: width, depth. */
export const SIZE: Record<string, [number, number]> = { 'bar-counter': [3.08, 0.76], 'back-shelf': [1.68, 0.44], 'lobby-sofa': [1.72, 0.84], 'lobby-sofa-3': [2.42, 0.84], 'lobby-table': [1, 0.55], 'manor-fireplace': [2.1, 0.8], 'office-aquarium': [1.01, 0.42], 'torchiere-lamp': [0.37, 0.37], 'coat-stand': [0.4, 0.4], 'gumball-machine': [0.44, 0.42], 'hifi-stack': [0.52, 0.48], 'mood-lamp': [0.16, 0.16], 'flower-stand': [1.44, 0.71], 'bus-shelter': [4.66, 1.4], 'air-hockey-table': [1.22, 2.38], 'grand-piano': [1.5, 2], popcorn: [0.6, 0.52], 'fridge-cooler': [1.6, 0.87], 'retro-chair': [0.88, 0.9], 'bistro-table': [0.6, 0.6], 'bistro-chair': [0.34, 0.34], 'bar-stool': [0.34, 0.34], armchair: [0.8, 0.84], 'upright-cabinet': [0.68, 0.88], 'pinball-machine': [0.78, 1.4], 'claw-crane': [0.95, 1], 'pool-table': [2.25, 1.3], 'foosball-table': [1.47, 1.35], 'music-box': [0.86, 0.66], 'parlour-plant': [0.5, 0.5], 'floor-planter': [0.5, 0.5], 'pa-speaker': [0.5, 0.5], 'vending-machine': [0.9, 0.84], 'street-bench': [1.8, 0.54], 'ash-urn': [0.3, 0.3], 'planter-box': [1.67, 0.64] };

function put(stage: number, model: string, x: number, z: number, yaw = 0, seats: [x: number, z: number, h: number][] = [], tint?: Record<string, string>): void {
  PROPS.push({ model, x, z, yaw, stage, tint });
  const s = SIZE[model], c = Math.cos(yaw), n = Math.sin(yaw);
  if (s) solid.push({ x, z, w: Math.abs(s[0] * c) + Math.abs(s[1] * n), d: Math.abs(s[0] * n) + Math.abs(s[1] * c), stage });
  for (const [a, b, h] of seats) SEATS.push({ x: x + a * c + b * n, z: z - a * n + b * c, yaw, h, kind: h > 0.6 ? 'bar' : 'table', stage });
}
const chair = (st: number, x: number, z: number, yaw: number) => put(st, 'bistro-chair', x, z, yaw, [[0, 0.02, 0.46]]);
function table(st: number, x: number, z: number): void { put(st, 'bistro-table', x, z); TABLES.push({ x, z, stage: st }); }
function roundTable(st: number, x: number, z: number, chairs: number, turn = 0): void {
  table(st, x, z);
  for (let i = 0; i < chairs; i++) { const a = turn + (i / chairs) * PI * 2; chair(st, x + Math.sin(a) * 0.72, z + Math.cos(a) * 0.72, a + PI); }
}
const COGNAC = { cloth: '#a8623a', band: '#7d4527', back: '#975633', accent: '#e0b25a' }, GREEN = { cloth: '#3f7a66', band: '#2c5a4b', back: '#376b59', accent: '#e0b25a' };
const armchair = (st: number, x: number, z: number, yaw: number) => put(st, 'armchair', x, z, yaw, [[0, 0.06, 0.52]]);
const sofa = (st: number, x: number, z: number, yaw: number, tint = COGNAC) => put(st, 'lobby-sofa', x, z, yaw, [[-0.4, 0.06, 0.52], [0.4, 0.06, 0.52]], tint);
function lowTable(st: number, x: number, z: number, yaw: number, spot: Point & { yaw: number }): void { put(st, 'lobby-table', x, z, yaw); TABLES.push({ x, z, stage: st, spot }); }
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
const on = (stage: number, model: string, x: number, y: number, z: number, yaw = 0) => void PROPS.push({ model, x, y, z, yaw, stage });
on(0, 'espresso-machine', 2.45, COUNTER, -2.95, PI); on(0, 'soda-fountain', -2.6, COUNTER, -2.95, PI);
// ---- sections that open when it gets crowded ----
for (let s = 1; s <= MAX_STAGE; s++) {
  const c = -3.5 - BAY * s;
  counter(s, c + 0.3); put(s, 'back-shelf', c + 1.2, -4.74); put(s, 'back-shelf', c - 0.6, -4.74);
  nook(s, c + 1.6, s === 2 ? GREEN : COGNAC); nook(s, c - 1.6, s === 2 ? COGNAC : GREEN);
  put(s, 'floor-planter', c - 2.9, -4.4); on(s, 'framed-art', c - 2.3, 1.75, -4.95); on(s, s === 2 ? 'soda-fountain' : 'slush', c + 1.45, COUNTER, -2.95, PI);
  if (s < 3) put(s, 'fridge-cooler', c + 2.75, -4.5);
  if (s === 1) { put(s, 'pool-table', c + 0.9, 0.1); roundTable(s, c - 2.1, 0, 3); }
  if (s === 2) { put(s, 'foosball-table', c + 2, 0); put(s, 'air-hockey-table', c - 1, 0, PI / 2); }
  if (s === 3) { put(s, 'grand-piano', c - 1.6, -0.1, PI / 2); put(s, 'popcorn', c + 2.9, -4.6); roundTable(s, c + 1.5, 0, 3); for (const d of [-0.95, 0]) put(s, 'retro-chair', c + 0.1, d, -PI / 2, [[0, 0.08, 0.44]]); }
}
// ---- street ----
export const PHARMACY_X = 10.26, ATM_X = 7.3;
solid.push({ x: ATM_X, z: 5.45, w: 0.7, d: 0.5, stage: 0 });
// The far pavement, across the road: trees, the info pillar and the cafe tables stand in the way.
for (const x of [-14, -1, 13]) solid.push({ x, z: 15.5, w: 0.5, d: 0.5, stage: 0 });
for (const x of [-11.1, 13.9]) solid.push({ x, z: 15.9, w: 0.6, d: 1.9, stage: 0 });
solid.push({ x: -3.6, z: 15.6, w: 1.2, d: 1.2, stage: 0 });
put(0, 'vending-machine', 6.15, 5.66); put(0, 'ash-urn', 2.6, 5.7); put(0, 'street-bench', -2.6, 5.75); put(0, 'planter-box', -6.4, 5.75); put(0, 'flower-stand', -4.5, 5.75); put(0, 'bus-shelter', -11, 7.35); put(0, 'planter-box', 0.6, 5.75);

// ---- park: a real one on the far side of the road, with houses behind it ----
/** Grass: centre x, centre z, width, depth. The kerb is at z = 14.75, the pavement slab ends at z = 24.7, and the houses stand behind it. */
export const PARK_PATCH = { x: 8.75, z: 19.65, w: 8.5, d: 9.6 };
/** The cat's hole, at the back of the park, and how far it strolls from it each way. */
export const CAT_HOLE_POS = { x: 8.75, z: 23.0 };
export const CAT_ROAM = { x: 1.4, z: 0.8 };
/** The zoo shop behind the park, in the row of houses: its door is on the axis of the path, and its front is at z (the street side). It is 6 m wide, like the other shops. */
export const ZOO = { x: 8.75, z: 24.8, w: 6.02 };
/** Benches either side of the path, turned towards it. */
const PARK_BENCH_AT: [number, number, number][] = [[7.5, 18.0, PI / 2], [10.0, 18.0, -PI / 2], [7.5, 21.0, PI / 2], [10.0, 21.0, -PI / 2]];
for (const [x, z, yaw] of PARK_BENCH_AT) put(0, 'street-bench', x, z, yaw);
put(0, 'ash-urn', 6.4, 19.5); put(0, 'ash-urn', 11.1, 19.5); put(0, 'planter-box', 6.4, 24.1); put(0, 'planter-box', 11.1, 24.1);
/** Trees and lamps of the park are built in the street scene; nobody walks through them. */
export const PARK_TREES: [number, number][] = [[5.6, 17.2], [11.9, 17.2], [5.6, 23.4], [11.9, 23.4]];
export const PARK_LAMPS: [number, number][] = [[5.2, 15.3], [12.3, 15.3]];
for (const [x, z] of PARK_TREES) solid.push({ x, z, w: 0.5, d: 0.5, stage: 0 });
for (const [x, z] of PARK_LAMPS) solid.push({ x, z, w: 0.35, d: 0.35, stage: 0 });

/** Only players sit here, so guests keep to the hall. */
/** Street furniture that is built in the street scene, not placed as a prop: trees, lamps, the info pillar, the cash machine and the cafe sets across the road. Nobody walks through them. */
for (const [x, z, w, d] of [[-15.5, 7.75, 0.5, 0.5], [13.6, 7.75, 0.5, 0.5], [-14, 15.5, 0.5, 0.5], [-1, 15.5, 0.5, 0.5], [13, 15.5, 0.5, 0.5], [-17, 8.1, 0.35, 0.35], [-4.4, 8.1, 0.35, 0.35], [8, 8.1, 0.35, 0.35], [19, 8.1, 0.35, 0.35], [-3.6, 15.6, 0.55, 0.55], [ATM_X, 5.75, 0.85, 0.6], [-11.1, 15.9, 1.0, 1.7], [13.9, 15.9, 1.0, 1.7]]) solid.push({ x, z, w, d, stage: 0 });
export const BENCH: Seat[] = [-0.5, 0.5].map((d) => ({ x: -2.6 + d, z: 5.78, yaw: 0, h: 0.46, kind: 'table', stage: 0 }));
/** Park benches: two seats each, spread along the bench. */
export const PARK_BENCHES: Seat[] = PARK_BENCH_AT.flatMap(([x, z, yaw]) => [-0.5, 0.5].map((d) => ({ x, z: z + d, yaw, h: 0.46, kind: 'table' as const, stage: 0 })));
/** Seats outside that only players use: the bus stop, cafe chairs across the road, and park benches. */
export const OUTSEATS: Seat[] = [...BENCH, ...PARK_BENCHES, ...[-0.9, 0.9].map((d) => ({ x: -11 + d, z: 7.0, yaw: 0, h: 0.46, kind: 'table' as const, stage: 0 })), ...[-11.1, 13.9].flatMap((x) => [[15.25, 0], [16.55, Math.PI]].map(([z, yaw]) => ({ x, z, yaw, h: 0.46, kind: 'table' as const, stage: 0 })))];
export const STREET_ENDS: Point[] = [{ x: -12.4, z: 5.9 }, { x: 12.4, z: 7.1 }];
export const START_IN: Point = { x: 3.2, z: 1.9 };
export const START_OUT: Point = { x: 3.9, z: 7.6 };
export const KEEPER: Point = { x: 0, z: -3.8 };
export const keeperAt = (stage: number): Point => ({ x: -3.2 - BAY * stage, z: -3.8 });
export const DANCE: Point = { x: 3.6, z: 0.9 };
export const SING: Point & { yaw: number } = { x: 5.75, z: 1, yaw: -PI / 2 };
export const SMOKE: Point = { x: 2.4, z: 6.6 };
/** Karaoke screen on the right wall: x, y, z, width, height. */
export const SCREEN = [6.9, 2.35, 1, 2.7, 1.52] as const;

/** Windows of the street wall, per section: [from, to]. */
export const windowsOf = (stage: number): [number, number][] => (stage ? [[-3.5 - BAY * stage - 2.9, -3.5 - BAY * stage - 0.3], [-3.5 - BAY * stage + 0.3, -3.5 - BAY * stage + 2.9]] : [[-6.4, -3.6], [-3.1, -0.3], [0.2, 3]]);

/** Rooms behind the back wall, each with one doorway [from, to] in it: the scullery right behind the bar, and an unlit passage in the far corner. Listed from left to right, without overlaps. */
export interface Backroom { id: string; x0: number; x1: number; z: number; door: [number, number]; h: number }
export const BACKROOMS: Backroom[] = [{ id: 'games', x0: -13.2, x1: -1.9, z: -12.6, door: [-4.05, -2.75], h: 2.3 }, { id: 'scullery', x0: -1.6, x1: 3.2, z: -8.4, door: [-0.1, 1.1], h: 2.15 }, { id: 'passage', x0: 4.62, x1: 6.6, z: -9.4, door: [4.66, 5.9], h: 2.3 }];
/** Where somebody stands to wash glasses. */
export const SINKS: (Point & { yaw: number })[] = [0.7, 2.2].map((x) => ({ x, z: -7.35, yaw: PI }));
/** In front of the staff door, at the dark end of the passage. */
export const STAFF_DOOR: Point & { yaw: number } = { x: 5.75, z: -8.75, yaw: PI };
solid.push({ x: 1.45, z: -8.05, w: 3.36, d: 0.7, stage: 0 }, { x: -1.28, z: -6.9, w: 0.56, d: 1.9, stage: 0 }, { x: 6.08, z: -6.35, w: 1, d: 0.95, stage: 0 }, { x: 4.9, z: -9.05, w: 0.5, d: 0.45, stage: 0 });
/** The games room: billiards and air hockey in the middle, machines along the far wall, sofas by the door. */
const hall = PROPS.length;
for (const x of [-5.4, -8.6]) put(0, 'pool-table', x, -8.5);
put(0, 'air-hockey-table', -11.6, -8.5);
for (const x of [-9.6, -10.6]) put(0, 'pinball-machine', x, -11.8);
for (const x of [-6.9, -7.8]) put(0, 'upright-cabinet', x, -12.08);
put(0, 'claw-crane', -5.5, -12.02); put(0, 'gumball-machine', -4.5, -12.3); put(0, 'popcorn', -12.75, -12.25);
for (const x of [-6.2, -8.6]) sofa(0, x, -5.72, PI, GREEN);
sofa(0, -11.6, -5.72, PI); roundTable(0, -3, -11, 2, PI / 2);
export const GAMES_PROPS = PROPS.splice(hall);
/** The rear of the building: a service corridor behind all the rooms and a lounge at its east end. With the games room and the passage they close a loop, so the whole back of the bar can be walked round. */
export const BACK_Z = -15;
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
const LOUNGE = LOOP.lounge, loungeFirst = PROPS.length;
for (const x of [8.3, 10.9]) put(0, 'lobby-sofa', x, -11.9, 0);
put(0, 'lobby-sofa-3', 11.55, -8.4, -PI / 2); put(0, 'lobby-table', 10.0, -8.4, PI / 2); put(0, 'armchair', 8.6, -9.2, PI / 2); put(0, 'armchair', 8.6, -7.4, PI / 2);
put(0, 'parlour-plant', 7.1, -5.95); put(0, 'parlour-plant', 12.1, -5.95); put(0, 'torchiere-lamp', 7.1, -11.9); put(0, 'carpet', 9.6, -8.4, PI / 2);
export const LOUNGE_PROPS = PROPS.splice(loungeFirst);
/** The bar hall seen as walls for walking: thin boxes, doorways left open. */
function walls(x0: number): Rect[] {
  const W = 0.12, hz = (a: number, b: number, z: number, d = W): Rect => ({ x: (a + b) / 2, z, w: b - a, d }), vz = (z0: number, z1: number, x: number): Rect => ({ x, z: (z0 + z1) / 2, w: W, d: z1 - z0 });
  const gap = (a: number, b: number, z: number, [g0, g1]: [number, number]) => [hz(a, g0, z), hz(g1, b, z)];
  const out: Rect[] = [];
  // The hall's back wall, with a doorway for each room.
  let from = x0;
  for (const r of BACKROOMS) { out.push(hz(from, r.door[0], -5.05, 0.3)); from = r.door[1]; }
  out.push(hz(from, 13, -5.05, 0.3));
  for (const r of BACKROOMS) {
    out.push(vz(r.z, -5.2, r.x0), ...(r.id === 'games' ? [] : [hz(r.x0, r.x1, r.z)]));
    // The passage opens east into the lounge; the games room opens at its back into the corridor.
    if (r.id === 'passage') out.push(vz(r.z, LOOP.passageSide[0], r.x1), vz(LOOP.passageSide[1], -5.2, r.x1)); else out.push(vz(r.z, -5.2, r.x1));
  }
  out.push(...gap(BACKROOMS[0].x0, BACKROOMS[0].x1, BACKROOMS[0].z, LOOP.gamesBack));
  // The lounge and the corridor behind everything.
  out.push(vz(LOUNGE.z0, BACKROOMS[2].z, LOUNGE.x0), hz(LOUNGE.x0, LOUNGE.x1, -5.5), vz(LOUNGE.z0, -5.5, LOUNGE.x1), ...gap(LOUNGE.x0, LOUNGE.x1, LOUNGE.z0, LOOP.loungeBack), hz(-1.9, LOUNGE.x0, LOOP.wallZ), vz(LOOP.corridor.z0, LOOP.corridor.z1, LOOP.corridor.x0));
  return out;
}
/** The far end of the walkable street: the back of the park. */
const PARK_END_Z = 24.4;
export function createNav(stage = 0): NavGrid {
  const l = leftEdge(stage), x0 = Math.min(l, -13), wall = (a: number, b: number): Rect => ({ x: (a + b) / 2, z: 5.1, w: b - a, d: 0.2 });
  return new NavGrid(x0, 13, BACK_Z, PARK_END_Z, [...walls(x0),
    // The cafés and houses along the far side, up to where the park begins.
    { x: (x0 + 4.4) / 2, z: 21, w: 4.4 - x0, d: 6.8 },
    ...solid.filter((r) => r.stage <= stage), wall(x0, DOOR_X - 0.62), wall(DOOR_X + 0.62, 13),
    { x: 10.1, z: 0, w: 6.2, d: 10.4 }, ...(l > x0 ? [{ x: (l + x0) / 2, z: 0, w: l - x0, d: 10 }] : []),
  ]);
}

/** Bicycles everybody shares, and where they stand in an empty street. */
export interface BikeState { id: number; x: number; z: number; yaw: number; by: string | null }
export const BIKES: (Point & { yaw: number })[] = [{ x: -8.4, z: 6, yaw: PI / 2 }, { x: 10.6, z: 6, yaw: -PI / 2 }, { x: 6.9, z: 15.9, yaw: PI / 2 }, { x: 10.7, z: 15.9, yaw: -PI / 2 }];
/** Nobody rides closer to the bar's wall than this, so nobody rides in. */
export const RIDE_Z = 5.7;
/** Where a bicycle ends up when somebody leaves it here: never on the road, inside a wall or indoors. */
export function parkAt(nav: NavGrid, p: Point): Point {
  const z = Math.max(p.z, RIDE_Z), to = { x: p.x, z: z > 8.2 && z < 14.8 ? (z < 11.5 ? 7.9 : 15.2) : z };
  return nav.isFree(to.x, to.z) ? to : (nav.path(to, to).at(-1) ?? to);
}

/** The framed plan of the hall on the street wall, next to the door: x, y, z, width, height. */
export const BOARD = [5.95, 1.7, 4.92, 1.6, 1] as const;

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
  { id: 'staff', title: 'Службовий вхід', stage: 0, spot: STAFF_DOOR, box: [STAFF_DOOR.x, 1.2, -9.25, 1.2, 2.4, 0.3], actions: [['staff', 'Ввести код']] },
  { id: 'music', title: 'Музичний автомат', stage: 0, spot: { x: 3.55, z: -3.85, yaw: PI }, box: [3.55, 0.8, -4.62, 0.9, 1.6, 0.7], actions: [['music', 'Музика'], ['dance', 'Танцювати']] },
  { id: 'plan', title: 'Куточок споживача', stage: 0, spot: { x: BOARD[0], z: 4.1, yaw: 0 }, box: [BOARD[0], BOARD[1], BOARD[2], BOARD[3], BOARD[4], 0.12], actions: [['plan', 'План і правила']] },
  { id: 'vending', title: 'Автомат', outside: true, stage: 0, spot: { x: 6.15, z: 6.5, yaw: PI }, box: [6.15, 0.95, 5.66, 0.9, 1.9, 0.84], actions: [['shop', 'Купити щось']] },
  { id: 'pharmacy', title: 'Аптека', outside: true, stage: 0, spot: { x: PHARMACY_X, z: 6.4, yaw: PI }, box: [PHARMACY_X, 1.9, 5.55, 5.2, 3.8, 0.8], actions: [['medicine', 'Купити ліки']] },
  { id: 'zoo', title: 'Зоомагазин', outside: true, stage: 0, spot: { x: ZOO.x, z: 23.9, yaw: 0 }, box: [ZOO.x, 1.3, ZOO.z + 0.1, 3.4, 2.6, 0.5], actions: [['petfood', 'Купити корм']] },
  { id: 'atm', title: 'ПублічнийБанк', outside: true, stage: 0, spot: { x: ATM_X, z: 6.25, yaw: PI }, box: [ATM_X, 0.95, 5.5, 0.7, 1.9, 0.6], actions: [['atm', 'Поповнити гаманець']] },
  { id: 'bench', title: 'Лавка', outside: true, stage: 0, spot: { x: -2.6, z: 6.4, yaw: 0 }, box: [-2.6, 0.45, 5.75, 1.8, 0.9, 0.6], actions: [['sit', 'Сісти']] },
  { id: 'smoke', title: 'Місце для куріння', outside: true, stage: 0, spot: { ...SMOKE, yaw: 0.5 }, box: [2.6, 0.4, 5.7, 0.5, 0.8, 0.5], actions: [['smoke', 'Покурити']] },
  ...TABLES.map((t, i): Station => ({ id: `table${i}`, title: 'Столик', stage: t.stage, spot: t.spot ?? { x: t.x, z: t.z - 0.75, yaw: 0 }, box: [t.x, 0.4, t.z, 0.65, 0.8, 0.65], actions: [['sit', 'Сісти'], ['ttt', 'Хрестики-нулики'], ['four', 'Чотири в ряд'], ['dice', 'Кості']] })),
];

/** Ad places: x, y, z, yaw, width, height. Place 5 is the karaoke screen between songs; place 6 hangs on the sliding wall. */
export const AD_SLOTS: { id: number; name: string; at: [number, number, number, number, number, number] }[] = [
  { id: 1, name: 'Біля музичного автомата', at: [3.75, 2.55, -4.9, 0, 1.45, 0.95] },
  { id: 2, name: 'Біля ігрових автоматів', at: [6.9, 2.75, -3.2, -PI / 2, 1.7, 1.05] },
  { id: 3, name: 'Біля входу', at: [6.9, 2.3, 4, -PI / 2, 1.1, 1.5] },
  { id: 4, name: 'На фасаді, біля дверей', at: [3.36, 1.75, 5.3, 0, 0.62, 0.95] },
  { id: 5, name: 'Екран над сценою', at: [SCREEN[0], SCREEN[1], SCREEN[2], -PI / 2, SCREEN[3], SCREEN[4]] },
  { id: 6, name: 'Розсувна стіна', at: [0.12, 2.3, 0.6, PI / 2, 2.2, 1.3] },
];
