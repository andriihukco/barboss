import { useState } from 'react';
import { BARMAN_NAME, type Counter } from '../game/barman';

const BELL = <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden><path d="M12 3a1.6 1.6 0 0 1 1.6 1.6v.5a6 6 0 0 1 4.4 5.8v3.6l1.6 2.3a.8.8 0 0 1-.7 1.2H5.1a.8.8 0 0 1-.7-1.2L6 14.5v-3.6a6 6 0 0 1 4.4-5.8v-.5A1.6 1.6 0 0 1 12 3Zm-2.2 16h4.4a2.2 2.2 0 0 1-4.4 0Z" /></svg>;

/**
 * The first counter stands empty: Пилип is out and no player keeps it. One action, ringing for him; while he is on the way or on the
 * bus the line says so instead. Anybody may also step behind the counter themselves («Стати за стійку» on the counter).
 * No error state: the bell is this browser's own, nothing can fail.
 */
export function Bell({ counter, onRing }: { counter: Counter; onRing: () => void }) {
  const [rung, setRung] = useState(false);
  const status = counter === 'coming' ? `${BARMAN_NAME} іде до стійки` : counter === 'bus' ? `${BARMAN_NAME} в автобусі, скоро повернеться` : null;
  return (
    <section className="panel smoke-bar bell-bar" aria-label="Барна стійка" aria-busy={counter !== 'empty'}>
      {status ? <p role="status" className="flex items-center gap-2 text-sm font-bold"><span className="text-gold">{BELL}</span>{status}</p> : <>
        <p className="text-center text-sm font-bold">За стійкою нікого</p>
        <button className={`btn btn-primary min-h-11 ${rung ? 'bell-ring' : ''}`} onAnimationEnd={() => setRung(false)} onClick={() => { setRung(true); onRing(); }}>{BELL}Покликати Пилипа</button>
      </>}
    </section>
  );
}
