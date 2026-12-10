/** The stairs, as straight flights. On the ground floor two stand side by side: one only up (west), one only down (east). Upstairs there is
 *  one flight down and in the cellar one flight up. A flight is only walked part of the way: the picture fades and the hero comes off the
 *  matching flight on the other floor, so no floor is ever drawn through another's stairs. */
export type StairFloor = 'ground' | 'upper' | 'basement';
export interface Flight {
  floor: StairFloor; to: StairFloor;
  /** Middle of the flight. */
  x: number;
  /** The edge of the first step; the flight runs `run` metres north (towards -z) from it. */
  foot: number; run: number;
  /** Height gained (or lost, when negative) over the whole way: the run and the coil. */
  rise: number;
  /** After the run the way winds round a shaft behind the wall: `r` is the radius of the walked line, `side` which way the axis lies from the flight (-1 west, 1 east). */
  coil?: { r: number; turns: number; side: -1 | 1 };
}
export const FLIGHT_WIDTH = 0.8;
export const FLIGHTS: Flight[] = [
  { floor: 'ground', to: 'upper', x: -0.95, foot: -13.35, run: 3.05, rise: 3.3, coil: { r: 1, turns: 1.25, side: -1 } },
  { floor: 'ground', to: 'basement', x: 0.95, foot: -13.35, run: 3.05, rise: -3.3, coil: { r: 1, turns: 1.25, side: 1 } },
  { floor: 'upper', to: 'ground', x: 0, foot: -12.7, run: 1.7, rise: -1.2 },
  { floor: 'basement', to: 'ground', x: 0, foot: -12.7, run: 1.7, rise: 1 },
];
export const flightFrom = (floor: string, to: string): Flight | null => FLIGHTS.find((f) => f.floor === floor && f.to === to) ?? null;
/** The floor a flight takes up, from its first step back to `end` (the north wall behind it): nobody walks there. */
export const flightRect = (f: Flight, end: number): { x: number; z: number; w: number; d: number } => ({ x: f.x, z: (f.foot + end) / 2, w: FLIGHT_WIDTH, d: f.foot - end });

/** The axis of a flight's coil. */
export const coilAxis = (f: Flight): { x: number; z: number } | null => (f.coil ? { x: f.x + f.coil.side * f.coil.r, z: f.foot - f.run } : null);
/** How far a hero walks from the first step to the end of the way, in metres. */
export const flightLength = (f: Flight): number => f.run + (f.coil ? 2 * Math.PI * f.coil.r * f.coil.turns : 0);
/** Where the walked line is `s` metres from the first step: straight for the run, then round the axis, the height rising evenly. */
export function flightAt(f: Flight, s: number): { x: number; y: number; z: number; angle: number } {
  const total = flightLength(f), y = FLOOR_Y[f.floor] + f.rise * Math.min(1, Math.max(0, s / total));
  if (!f.coil || s <= f.run) return { x: f.x, y, z: f.foot - Math.min(s, f.run), angle: 0 };
  const a = (s - f.run) / f.coil.r, axis = coilAxis(f)!;
  return { x: axis.x - f.coil.side * f.coil.r * Math.cos(a), y, z: axis.z - f.coil.r * Math.sin(a), angle: a };
}
const FLOOR_Y: Record<StairFloor, number> = { ground: 0, upper: 3.8, basement: -3.8 };
