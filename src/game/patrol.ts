import { CROSSING, ROAD } from './layout';
import { CYCLE_MS } from './lights';

/** How far the officer sees, in metres. */
export const COP_SIGHT = 12;
const SPEED = 1.4, SIDE_N = ROAD.z0 - 0.95, SIDE_F = ROAD.z1 + 0.5, X = CROSSING.x;
export interface Spot { x: number; z: number; yaw: number; moving: boolean }
interface Key { t: number; x: number; z: number }

/**
 * His beat, a loop of two light cycles (80 s) that depends only on the shared clock: so every player sees him in the same place, and the server knows where he stood.
 * He crosses the road at the zebra on the people's green, walks along the far pavement to the west and back, waits for green, crosses again,
 * and walks the near pavement from the bus stop to the pharmacy and back. He is near the crossing only a fraction of the time.
 */
function build(): Key[] {
  const keys: Key[] = [], at = { x: X, z: SIDE_N };
  let t = 0;
  const push = () => keys.push({ t, x: at.x, z: at.z });
  const go = (x: number, z: number) => { t += Math.hypot(x - at.x, z - at.z) / SPEED; at.x = x; at.z = z; push(); };
  const wait = (s: number) => { t += s; push(); };
  const until = (ms: number) => { if (t > ms / 1000) throw new Error(`the beat is too long: ${t}s > ${ms / 1000}s`); wait(ms / 1000 - t); };
  push();
  until(500); go(X, SIDE_F);                       // across on green
  go(-4, SIDE_F); wait(2.5); go(12, SIDE_F); go(X, SIDE_F); // the far pavement, west and back east
  until(CYCLE_MS + 500); go(X, SIDE_N);            // back across on the next green
  go(-6, SIDE_N); wait(2.5); go(12.3, SIDE_N); go(X, SIDE_N); // the near pavement
  until(2 * CYCLE_MS);
  return keys;
}
const ROUTE = build(), PERIOD = 2 * CYCLE_MS / 1000;

/** Where the officer is at the shared time `ms`, which way he faces, and whether he is walking. */
export function copAt(ms: number): Spot {
  const t = (((ms / 1000) % PERIOD) + PERIOD) % PERIOD;
  let i = ROUTE.findIndex((k) => k.t > t);
  if (i < 0) i = ROUTE.length - 1;
  if (i === 0) i = 1;
  const a = ROUTE[i - 1], b = ROUTE[i], span = b.t - a.t, u = span > 0 ? (t - a.t) / span : 1, dx = b.x - a.x, dz = b.z - a.z, moving = Math.hypot(dx, dz) > 0.01;
  // Standing, he faces the road.
  return { x: a.x + dx * u, z: a.z + dz * u, yaw: moving ? Math.atan2(dx, dz) : a.z < ROAD.mid ? 0 : Math.PI, moving };
}
