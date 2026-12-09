import { useCallback, useEffect, useState } from 'react';
import { CCTV } from '../game/cctv';

const clock = () => new Date().toLocaleTimeString('uk-UA', { hour12: false });
const wrap = (i: number) => (i + CCTV.length) % CCTV.length;

/** The security room: the list of cameras, and one of them over the whole screen with its neighbours one step away. */
export function Cameras({ onView, onExit, onPreview, onWall, start = null }: {
  onView: (camera: number | null) => void; onExit: () => void; start?: number | null;
  /** Where the live picture of a camera is to be painted (null: that preview is gone). */
  onPreview?: (camera: number, canvas: HTMLCanvasElement | null) => void;
  /** Hands the game what to call when a wall screen in the room is tapped. */
  onWall?: (open: ((camera: number) => void) | null) => void;
}) {
  const [at, setAt] = useState<number | null>(start), [time, setTime] = useState(clock);
  const show = useCallback((i: number | null) => { setAt(i); onView(i); }, [onView]);
  useEffect(() => { onWall?.(show); return () => onWall?.(null); });
  useEffect(() => { const t = setInterval(() => setTime(clock()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (e.key === 'Escape') { if (at === null) onExit(); else show(null); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') show(wrap((at ?? 0) + (at === null ? 0 : e.key === 'ArrowRight' ? 1 : -1)));
      else if (n >= 1 && n <= CCTV.length) show(n - 1);
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true);
  }, [at, show, onExit]);

  if (at === null) return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center md:inset-y-0 md:right-0 md:left-auto">
      <section role="dialog" aria-label="Кімната охорони" className="panel pointer-events-auto flex max-h-[52dvh] w-full flex-col !rounded-b-none p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-wood md:h-full md:max-h-none md:w-80 md:!rounded-none md:!rounded-l-3xl">
        <h2 className="text-xl font-black">Кімната охорони</h2>
        <p className="mb-2 text-sm font-bold text-wood/60">Оберіть камеру</p>
        <div className="scroll-y grid min-h-0 flex-1 auto-rows-max grid-cols-2 content-start gap-2 md:grid-cols-1">
          {CCTV.map((c, i) => (
            <button key={c.id} className="cctv-card" onClick={() => show(i)}>
              <canvas ref={(el) => onPreview?.(i, el)} width={320} height={208} aria-hidden="true" />
              <span>{i + 1}. {c.label}</span>
            </button>
          ))}
        </div>
        <button className="btn btn-primary mt-3 w-full shrink-0" onClick={onExit}>Вийти з кімнати</button>
      </section>
    </div>
  );
  return (
    <div role="dialog" aria-label={`Камера: ${CCTV[at].label}`} className="cctv absolute inset-0 z-30 flex flex-col justify-between">
      <div className="cctv-lines" aria-hidden="true" />
      <header className="relative flex items-center gap-3 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button className="hud-key !text-wood" aria-label="Назад" onClick={() => show(null)}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
        <p className="cctv-text" aria-live="polite">Камера {at + 1} · {CCTV[at].label}</p>
        <p className="cctv-text ml-auto tabular-nums"><span className="cctv-dot" aria-hidden="true" />Запис {time}</p>
      </header>
      <nav aria-label="Камери" className="relative flex items-center justify-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button className="btn btn-ghost !min-h-11 !min-w-11" aria-label="Попередня камера" onClick={() => show(wrap(at - 1))}>‹</button>
        {CCTV.map((c, i) => <button key={c.id} className={`btn !min-h-11 !min-w-11 !px-3 ${i === at ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={i === at} aria-label={c.label} onClick={() => show(i)}>{i + 1}</button>)}
        <button className="btn btn-ghost !min-h-11 !min-w-11" aria-label="Наступна камера" onClick={() => show(wrap(at + 1))}>›</button>
      </nav>
    </div>
  );
}
