import { useEffect, useRef, useState } from 'react';
import { DishwashScene, type WashState } from '../scene/dishwash';
import { GameScreen } from './GameScreen';

const GLASSES = 3, START: WashState = { glass: 1, glasses: GLASSES, dirt: 1, foam: 0, soap: 0, tap: false, done: false, ready: false };

/** What to do next, in the words of the wash itself. */
export const hint = (s: WashState): string =>
  s.done ? 'Усе чисте!' : s.foam > 0.15 && s.dirt < 0.15 ? 'Увімкніть кран, щоб змити піну' : s.dirt < 0.15 ? (s.foam > 0 ? 'Ще трохи змити' : 'Чисто!') : s.soap < 0.05 && s.foam < 0.1 ? 'Натисніть на дозатор, щоб узяти мило' : 'Тріть склянку губкою: затисніть і водіть';

/** Washing glasses in first person: real-looking water, glass, sponge and soap. `fail` shows what happens without WebGL. */
export function Dishwash({ onDone, onClose, fail }: { onDone: () => void; onClose: () => void; fail?: boolean }) {
  const box = useRef<HTMLDivElement>(null), scene = useRef<DishwashScene | null>(null), [s, setS] = useState<WashState>(START), [broken, setBroken] = useState(!!fail), done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    if (fail || !box.current) return;
    try { scene.current = new DishwashScene(box.current, GLASSES, (st) => { setS(st); if (st.done) setTimeout(() => done.current(), 900); }); } catch { setBroken(true); }
    return () => { scene.current?.dispose(); scene.current = null; };
  }, [fail]);
  const tap = () => { const on = !s.tap; scene.current?.setTap(on); setS((o) => ({ ...o, tap: on })); };
  return (
    <GameScreen title="Мийка" top={<div className="text-center text-xl font-black tabular-nums" aria-label={`Склянка ${s.glass} з ${s.glasses}`}>Склянка {s.glass} з {s.glasses}</div>} onClose={onClose}>
      <div className="game-table" style={{ borderRadius: 18, overflow: 'hidden' }}>
        <div ref={box} className="absolute inset-0" />
        {broken ? <div className="game-over"><div className="panel">
          <h3 className="text-xl font-black" role="alert">Не вдалося показати 3D-мийку</h3>
          <p className="my-3">Браузер не дає запустити графіку. Склянки можна помити швидко.</p>
          <button className="btn btn-primary w-full" autoFocus onClick={onDone}>Помити швидко</button>
        </div></div> : <>
          <p className="game-note" role="status">{hint(s)}</p>
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center gap-2">
            <div className="flex w-[min(320px,80%)] gap-3 text-xs font-bold text-white" aria-hidden>
              <label className="flex-1">Бруд<div className="mt-1 h-2 overflow-hidden rounded bg-black/40"><div className="h-full bg-[#b3123d] transition-all" style={{ width: `${Math.round(s.dirt * 100)}%` }} /></div></label>
              <label className="flex-1">Піна<div className="mt-1 h-2 overflow-hidden rounded bg-black/40"><div className="h-full bg-[#9ad8ee] transition-all" style={{ width: `${Math.round(s.foam * 100)}%` }} /></div></label>
              <label className="flex-1">Мило<div className="mt-1 h-2 overflow-hidden rounded bg-black/40"><div className="h-full bg-[#3fb34f] transition-all" style={{ width: `${Math.round(s.soap * 100)}%` }} /></div></label>
            </div>
            <div className="pointer-events-auto flex gap-3">
              <button className="btn btn-ghost" disabled={!s.ready} onClick={() => scene.current?.squeeze()}>Мило</button>
              <button className="btn btn-primary" aria-pressed={s.tap} onClick={tap}>{s.tap ? 'Закрити кран' : 'Відкрити кран'}</button>
            </div>
          </div>
        </>}
      </div>
    </GameScreen>
  );
}
