import { useEffect, useState } from 'react';
import { MAX_STAGE } from '../game/layout';
import type { Engine } from '../scene/Engine';

/** Opens with ?test in the address: fills the bar with computer guests to see how it grows and how fast it runs. */
export function TestPanel({ engine }: { engine: Engine }) {
  const [guests, setGuests] = useState<number | null>(null), [size, setSize] = useState<number | null>(null), [s, setS] = useState(engine.stats());
  useEffect(() => { const t = setInterval(() => setS(engine.stats()), 500); return () => clearInterval(t); }, [engine]);
  const set = (n: number | null, z = size) => { setGuests(n); setSize(z); engine.simulate(n, z); };
  return (
    <aside className="panel absolute right-2 top-28 z-20 grid w-60 gap-2 p-3 text-sm font-bold md:right-4 md:top-20" aria-label="Тест">
      <p className="tabular-nums">{s.fps} к/с, {s.draws} викликів, {Math.round(s.triangles / 1000)} тис. трикутників</p>
      <label>Гостей: {guests === null ? `${s.guests}, автоматично` : `${s.guests} із ${guests}`}<input type="range" min={0} max={80} value={guests ?? s.guests} className="time w-full" onChange={(e) => set(Number(e.target.value))} /></label>
      <div className="grid grid-cols-4 gap-1">{[10, 24, 50, 80].map((n) => <button key={n} className="chip !px-1" aria-pressed={guests === n} onClick={() => set(n)}>{n}</button>)}</div>
      <p>Розмір зали: {s.stage + 1} із {MAX_STAGE + 1}</p>
      <div className="grid grid-cols-5 gap-1">{[null, 0, 1, 2, 3].map((n) => <button key={String(n)} className="chip !px-1" aria-pressed={size === n} onClick={() => set(guests, n)}>{n === null ? 'Авто' : n + 1}</button>)}</div>
      <button className="chip" onClick={() => set(null, null)}>Як у грі</button>
    </aside>
  );
}
