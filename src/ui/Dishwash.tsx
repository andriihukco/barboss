import { useEffect, useRef, useState } from 'react';
import { DishwashScene, type WashState } from '../scene/dishwash';
import { GameScreen } from './GameScreen';

const GLASSES = 3, START: WashState = { glass: 1, glasses: GLASSES, dirt: 1, foam: 0, soap: 0, tap: false, done: false, ready: false }, NOTCHES = 5;

/** What to do next, in the words of the wash itself. */
export const hint = (s: WashState): string =>
  s.done ? 'Усе чисте' : s.foam > 0.15 && s.dirt < 0.15 ? 'Відкрийте кран, щоб змити піну' : s.dirt < 0.15 ? (s.foam > 0 ? 'Ще трохи змити' : 'Чисто') : s.soap < 0.05 && s.foam < 0.1 ? 'Візьміть мило з дозатора' : 'Затисніть і водіть по склянці';

/** How many of the five notches a meter fills: any amount at all shows at least one. */
export const notches = (v: number): number => (v <= 0.02 ? 0 : Math.max(1, Math.min(NOTCHES, Math.round(v * NOTCHES))));

/** Flat low-poly pictures, so a meter is told apart by shape as well as by colour. */
const ICON = {
  dirt: <polygon points="4,9 9,3 16,5 20,11 17,19 9,21 3,16" />,
  foam: <><polygon points="5,9 8,6 11,9 11,13 8,16 5,13" /><polygon points="13,5 16,3 19,5 19,9 16,11 13,9" /><polygon points="13,14 16,12 19,14 19,18 16,20 13,18" /></>,
  soap: <polygon points="12,2 18,11 18,16 15,21 9,21 6,16 6,11" />,
};

function Meter({ kind, name, value, fill }: { kind: keyof typeof ICON; name: string; value: number; fill: string }) {
  const n = notches(value);
  return (
    <div className="wash-meter" role="meter" aria-label={`${name}: ${n} з ${NOTCHES}`} aria-valuemin={0} aria-valuemax={NOTCHES} aria-valuenow={n}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill={fill} stroke="#1a1a1c" strokeWidth="1.5" strokeLinejoin="miter" aria-hidden>{ICON[kind]}</svg>
      <span className="wash-name">{name}</span>
      <span className="wash-notches" aria-hidden>{Array.from({ length: NOTCHES }, (_, i) => <i key={i} data-on={i < n} style={{ background: i < n ? fill : undefined }} />)}</span>
    </div>
  );
}

/**
 * Washing glasses in first person, in the low-poly look. `fail` shows what happens without WebGL; `loading` shows the screen before
 * the first frame (no scene is built).
 */
export function Dishwash({ onDone, onClose, fail, loading }: { onDone: () => void; onClose: () => void; fail?: boolean; loading?: boolean }) {
  const box = useRef<HTMLDivElement>(null), scene = useRef<DishwashScene | null>(null), [s, setS] = useState<WashState>(START), [broken, setBroken] = useState(!!fail), done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    if (fail || loading || !box.current) return;
    let sent = false;
    try { scene.current = new DishwashScene(box.current, GLASSES, (st) => { setS(st); if (st.done && !sent) { sent = true; setTimeout(() => done.current(), 900); } }); } catch { setBroken(true); }
    return () => { scene.current?.dispose(); scene.current = null; };
  }, [fail, loading]);
  // Both buttons answer on the press itself: the button changes at once, the scene follows on its next frame.
  const tap = () => { const on = !s.tap; scene.current?.setTap(on); setS((o) => ({ ...o, tap: on })); };
  const soap = () => scene.current?.squeeze();
  return (
    <GameScreen title="Мийка" top={<div className="text-center text-xl font-black tabular-nums" aria-label={`Склянка ${s.glass} з ${s.glasses}`}>Склянка {s.glass} з {s.glasses}</div>} onClose={onClose}>
      <div className="game-table wash-table">
        <div ref={box} className="absolute inset-0" />
        {broken ? <div className="game-over"><div className="panel">
          <h3 className="text-xl font-black" role="alert">Не вдалося показати 3D-мийку</h3>
          <p className="my-3">Браузер не дає запустити графіку. Склянки можна помити швидко.</p>
          <button className="btn btn-primary w-full" autoFocus onClick={onDone}>Помити швидко</button>
        </div></div> : <>
          <p className="game-note" role="status">{s.ready ? hint(s) : 'Готуємо мийку…'}</p>
          <div className="wash-dock">
            <div className="wash-meters">
              <Meter kind="dirt" name="Бруд" value={s.dirt} fill="#9a7650" />
              <Meter kind="foam" name="Піна" value={s.foam} fill="#ffffff" />
              <Meter kind="soap" name="Мило" value={s.soap} fill="#5fbf5a" />
            </div>
            <div className="wash-keys">
              <button className="btn btn-ghost" disabled={!s.ready || s.done} aria-busy={!s.ready} onClick={soap}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>{ICON.soap}</svg>Мило
              </button>
              <button className="btn btn-primary" disabled={!s.ready || s.done} aria-pressed={s.tap} onClick={tap}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="miter" aria-hidden>
                  <path d="M3 9h11v4" /><path d="M8 9V5h-3" />{s.tap && <path d="M14 16v2M14 21v1" />}
                </svg>
                {s.tap ? 'Закрити кран' : 'Відкрити кран'}
              </button>
            </div>
          </div>
        </>}
      </div>
    </GameScreen>
  );
}
