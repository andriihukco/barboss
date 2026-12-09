import { useEffect, useState } from 'react';
import { PUMP, type PumpView } from '../game/pump';
import { glass, layer } from './tokens';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** Counts down the seconds the server sent, without asking it every second. */
function useLeft(from: number): number {
  const [left, setLeft] = useState(from);
  useEffect(() => {
    setLeft(from);
    if (from <= 0) return;
    const end = Date.now() + from * 1000, timer = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 500);
    return () => clearInterval(timer);
  }, [from]);
  return left;
}

/**
 * The beer pump is broken: three parts lie in the cellar and the goods lift takes them up before the time is out.
 * One button at most (take the order); once in, the panel only counts. The parts and the lift are used in the scene.
 */
export function PumpTask({ view, busy, stacked, onTake }: { view: PumpView; busy: boolean; /** Another notice is on screen above: sit lower. */ stacked?: boolean; onTake: () => void }) {
  const left = useLeft(view.left), loaded = view.parts.filter((p) => p.state === 'loaded').length, carried = view.parts.filter((p) => p.state === 'mine').length;
  const full = !view.joined && view.team >= PUMP.team, running = view.left > 0;
  const title = view.joined ? `Деталі в ліфті: ${loaded} з ${view.parts.length}` : running ? `Команда в підвалі: ${view.team} з ${PUMP.team}` : 'Зламався насос';
  const text = view.joined ? (carried ? `Несете ${carried}. Віднесіть до ліфта біля південної стіни підвалу` : 'Деталі світяться в підвалі. Потрібна запальничка') : running ? 'Пиво повернеться, коли всі три деталі будуть у ліфті' : 'Пива немає. Три деталі лежать у підвалі';
  return (
    <aside className="absolute left-1/2 flex w-[min(21rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-3 rounded-2xl py-2 pl-3 pr-2" style={{ ...glass.bar, zIndex: layer.hud, top: `calc(env(safe-area-inset-top) + ${stacked ? 13 : 7.5}rem)` }} role="status" aria-live="polite">
      <div className="min-w-0 flex-1 text-sm">
        <b className="block">{title}{running && <span className="ml-2 tabular-nums" aria-label={`Лишилось ${clock(left)}`}>{clock(left)}</span>}</b>
        <span className="block opacity-80">{text}</span>
      </div>
      {!view.joined && <button className="btn btn-primary min-h-11 shrink-0" disabled={busy || full} aria-busy={busy} onClick={onTake}>{busy ? 'Беремо…' : full ? 'Команда повна' : running ? 'Приєднатися' : 'Взяти замовлення'}</button>}
    </aside>
  );
}
