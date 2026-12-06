/** The server's clock, learnt once: the traffic lights run on it, so a player whose own clock is wrong still sees the same colour as everybody else. */
let skew = 0;
export const serverNow = (): number => Date.now() + skew;
export async function syncClock(): Promise<void> {
  try {
    const t0 = Date.now(), r = await fetch('/api/health'), t1 = Date.now(), j = (await r.json()) as { now?: number };
    if (typeof j.now === 'number') skew = j.now - (t0 + t1) / 2;
  } catch { /* offline: the local clock is as good as any */ }
}
