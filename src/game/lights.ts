/**
 * The traffic lights at the zebra. One clock for everybody: the phase is a function of the (server) time, so every player, every car and the
 * server itself agree on the colour without a single message.
 *
 * 0 to 16 s: people walk, cars wait. 16 to 20 s: everybody waits. 20 to 37 s: cars go. 37 to 40 s: amber for cars, people still wait.
 */
export const CYCLE_MS = 40000, WALK_MS = 16000, CLEAR_MS = 4000, AMBER_MS = 3000, FLASH_MS = 3000;
export interface Signal { walk: 'green' | 'flash' | 'red'; cars: 'green' | 'amber' | 'red'; /** Milliseconds into the cycle. */ at: number }

export function signalAt(ms: number): Signal {
  const at = ((ms % CYCLE_MS) + CYCLE_MS) % CYCLE_MS;
  if (at < WALK_MS) return { walk: at > WALK_MS - FLASH_MS ? 'flash' : 'green', cars: 'red', at };
  if (at < WALK_MS + CLEAR_MS) return { walk: 'red', cars: 'red', at };
  if (at < CYCLE_MS - AMBER_MS) return { walk: 'red', cars: 'green', at };
  return { walk: 'red', cars: 'amber', at };
}
/** People face red for the whole of `ms` plus or minus `grace`: a clock that is a second off never fines anybody who walked on green. */
export const redFor = (ms: number, grace = 1500): boolean => [-grace, 0, grace].every((d) => signalAt(ms + d).walk === 'red');
/** The clock the server and the tests read; a test may set it. */
export const clock = { now: () => Date.now() };
