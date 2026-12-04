import { useEffect, useState } from 'react';
import { kyivClock } from '../game/time';

const DAY = 86400000, minutes = (d: Date) => { const [h, m] = kyivClock(d).split(':').map(Number); return h * 60 + m; };

/** The bar lives in Kyiv time. Moving the slider changes the light for this player only. */
export function TimeSlider({ onShift }: { onShift: (ms: number) => void }) {
  const [shift, setShift] = useState(0), [, tick] = useState(0), now = new Date(Date.now() + shift);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 5000); return () => clearInterval(t); }, []);
  const set = (ms: number) => { setShift(ms); onShift(ms); };
  return (
    <div className="flex items-center gap-2">
      <output className="w-[3.1rem] tabular-nums">{kyivClock(now)}</output>
      <input type="range" min={0} max={1439} step={5} value={minutes(now)} aria-label="Час доби" className="time w-24 md:w-36"
        onChange={(e) => { const real = minutes(new Date()); set(((Number(e.target.value) - real) * 60000) % DAY); }} />
      {shift !== 0 && <button className="chip !min-h-8 !px-3 !py-0 text-sm" title="Повернутися до справжнього часу" onClick={() => set(0)}>Зараз</button>}
    </div>
  );
}
