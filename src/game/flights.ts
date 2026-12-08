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
  /** Height gained (or lost, when negative) over the run. */
  rise: number;
}
export const FLIGHT_WIDTH = 0.8;
export const FLIGHTS: Flight[] = [
  { floor: 'ground', to: 'upper', x: -0.95, foot: -13.35, run: 2.4, rise: 1.6 },
  { floor: 'ground', to: 'basement', x: 0.95, foot: -13.35, run: 2.4, rise: -1.6 },
  { floor: 'upper', to: 'ground', x: 0, foot: -12.7, run: 1.7, rise: -1.2 },
  { floor: 'basement', to: 'ground', x: 0, foot: -12.7, run: 1.7, rise: 1 },
];
export const flightFrom = (floor: string, to: string): Flight | null => FLIGHTS.find((f) => f.floor === floor && f.to === to) ?? null;
/** The floor a flight takes up, from its first step back to `end` (the north wall behind it): nobody walks there. */
export const flightRect = (f: Flight, end: number): { x: number; z: number; w: number; d: number } => ({ x: f.x, z: (f.foot + end) / 2, w: FLIGHT_WIDTH, d: f.foot - end });
