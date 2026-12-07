import { useEffect, useState } from 'react';
import { countdown } from '../game/bus';
import { serverNow } from '../net/clock';
import './bus.css';

/** The server's clock, four times a second; a story passes a fixed time instead. */
export function useServerNow(fixed?: number): number {
  const [now, setNow] = useState(() => fixed ?? serverNow());
  useEffect(() => {
    if (fixed !== undefined) return setNow(fixed);
    const id = setInterval(() => setNow(serverNow()), 250);
    return () => clearInterval(id);
  }, [fixed]);
  return fixed ?? now;
}

/** Boarding ends this long before the bus leaves (the doors shut): `game/bus` decides the same. */
const LAST_STEP = 1500;

/**
 * Shown while the player is on the bus. The bus keeps the timetable: before it leaves the player may still step off (the doors are open),
 * after that nobody stops it, and the panel shows the way to the other stop and how long is left.
 */
export function BusRide({ from, to, depart, arrive, now: fixed, onLeave }: { from: string; to: string; depart: number; arrive: number; now?: number; onLeave: () => void }) {
  const now = useServerNow(fixed), moving = now >= depart, k = moving ? Math.min(1, (now - depart) / Math.max(1, arrive - depart)) : 0, open = now < depart - LAST_STEP;
  const pct = `${(k * 100).toFixed(1)}%`;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex flex-col items-center gap-2 px-4" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <section className={`bus${moving ? ' is-moving' : ''}`} aria-label={`Автобус до зупинки «${to}»`}>
        <div className="bus-head">
          <p className="bus-to">До «{to}»</p>
          <p className="bus-left" aria-hidden="true">{countdown((moving ? arrive : depart) - now)}</p>
        </div>
        <p className="bus-what">{moving ? 'Прибуття за розкладом' : open ? 'Відправлення за розкладом, двері відчинені' : 'Двері зачиняються'}</p>
        <div className="bus-route" role="progressbar" aria-label="Шлях до зупинки" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(k * 100)} aria-valuetext={moving ? `Прибуття через ${countdown(arrive - now)}` : `Відправлення через ${countdown(depart - now)}`}>
          <div className="bus-track" />
          <div className="bus-fill" style={{ width: pct }} />
          <span className="bus-node" style={{ left: '0%' }} />
          <span className="bus-node is-to" style={{ left: '100%' }} />
          <span className="bus-icon" style={{ left: pct }} aria-hidden="true">
            <span className="body"><span className="win" style={{ left: 6 }} /><span className="win" style={{ left: 16 }} /><span className="win" style={{ left: 26 }} /></span>
            <span className="wheel" style={{ left: 5 }} /><span className="wheel" style={{ right: 7 }} />
          </span>
        </div>
        <div className="bus-names"><span>{from}</span><span>{to}</span></div>
      </section>
      {open && <button className="bus-btn pointer-events-auto" onClick={onLeave}>Вийти з автобуса</button>}
    </div>
  );
}
