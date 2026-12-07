/**
 * The bus timetable. Like the traffic lights, it is a function of the server's clock: every player, every bus on every screen and the server
 * itself agree on where the buses are without a single message, and nobody can hold a bus or send it early.
 *
 * Two buses run the loop between the two stops, half a loop apart, so both stops have a bus at the same time. In each 40-second cycle
 * (the same length as the lights, so a bus always meets them in the same phase):
 *   5 s   a bus arrives at each stop and opens its doors
 *   20 s  the doors shut and both buses leave, on green for the cars
 *   45 s  (5 s of the next cycle) each arrives at the other stop.
 */

export const BUS_CYCLE_MS = 40000;
/** Milliseconds into the cycle when the buses arrive, how long they stand, and how long the ride to the other stop takes. */
export const BUS_ARRIVE_MS = 5000, BUS_DWELL_MS = 15000, BUS_RIDE_MS = BUS_CYCLE_MS - BUS_DWELL_MS;
/** The doors open a moment after the bus stops and shut a moment before it leaves; boarding ends a little before they shut. */
const DOORS_OPEN = 800, DOORS_SHUT = 1000, LAST_STEP = 1500;
/** The stops, in the order the buses serve them: a bus from one stop always goes to the other. */
export const BUS_STOP_NAMES = ['біля бару', 'біля парку'] as const;
export const otherStop = (stop: number): number => 1 - stop;

/** Milliseconds since the current (or last) arrival. */
const phase = (ms: number): number => ((((ms - BUS_ARRIVE_MS) % BUS_CYCLE_MS) + BUS_CYCLE_MS) % BUS_CYCLE_MS);

export interface BusNow {
  /** Standing at the stops, or on the road between them. */
  at: 'stop' | 'road';
  /** When the bus now at the stop arrived, or when the next one arrives (server ms). */
  arrive: number;
  /** When that bus leaves. */
  depart: number;
}

export function busAt(ms: number): BusNow {
  const p = phase(ms), arrive = p < BUS_DWELL_MS ? ms - p : ms - p + BUS_CYCLE_MS;
  return { at: p < BUS_DWELL_MS ? 'stop' : 'road', arrive, depart: arrive + BUS_DWELL_MS };
}
/** The doors of a bus standing at a stop are open. */
export const doorsOpen = (ms: number): boolean => { const p = phase(ms); return p >= DOORS_OPEN && p < BUS_DWELL_MS - DOORS_SHUT; };
/** Somebody may still get on. */
export const boardingOpen = (ms: number): boolean => { const p = phase(ms); return p >= DOORS_OPEN && p < BUS_DWELL_MS - LAST_STEP; };

/** The next `n` buses at a stop: when each arrives, leaves, and where it goes. The one standing there now comes first. */
export function timetable(stop: number, ms: number, n = 3): { arrive: number; depart: number; to: string }[] {
  const first = busAt(ms).arrive, to = BUS_STOP_NAMES[otherStop(stop)];
  return Array.from({ length: n }, (_, i) => ({ arrive: first + i * BUS_CYCLE_MS, depart: first + i * BUS_CYCLE_MS + BUS_DWELL_MS, to }));
}

/** A ride that leaves at `depart` ends at the other stop when the next bus arrives there. */
export const arrivalOf = (depart: number): number => depart + BUS_RIDE_MS;

/** "0:07", "1:23": whole seconds, never below zero. */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
