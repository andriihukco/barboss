import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';

/**
 * Drag a bottom sheet by its handle: it follows the finger, then settles on the nearest height (a quick flick counts for more).
 * `snaps` are heights in dvh. Dragging below the lowest one calls `dismiss`, if given.
 */
export function useSheet(snaps: number[], start: number, dismiss?: () => void, prop: 'height' | 'maxHeight' = 'height') {
  const [i, setI] = useState(start), [live, setLive] = useState<number | null>(null), at = useRef<{ y: number; t: number; v: number; last: number } | null>(null);
  const px = (n: number) => (n * innerHeight) / 100;
  const down = (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); at.current = { y: e.clientY, t: performance.now(), v: 0, last: e.clientY }; setLive(px(snaps[i])); };
  const move = (e: PointerEvent) => {
    const a = at.current; if (!a) return;
    const now = performance.now(), dt = Math.max(1, now - a.t); a.v = (a.last - e.clientY) / dt; a.last = e.clientY; a.t = now;
    setLive(Math.max(60, Math.min(innerHeight * 0.96, px(snaps[i]) + (a.y - e.clientY))));
  };
  const up = () => {
    const a = at.current, h = live; at.current = null; setLive(null);
    if (!a || h === null) return;
    const want = h + a.v * 220, tall = snaps.map(px);
    if (dismiss && want < tall[0] * 0.62) return dismiss();
    setI(tall.reduce((best, s, k) => (Math.abs(s - want) < Math.abs(tall[best] - want) ? k : best), 0));
  };
  const style: CSSProperties = { [prop]: live !== null ? `${live}px` : `${snaps[i]}dvh`, transition: live !== null ? 'none' : `${prop === 'height' ? 'height' : 'max-height'} .28s cubic-bezier(.2,.8,.2,1)` };
  return { style, index: i, set: setI, /** The share of the screen height the sheet covers now, also while it is dragged. */ share: (live !== null ? live : px(snaps[i])) / innerHeight, handle: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up } };
}

/** The grab bar on top of a sheet. The touch area is much bigger than the bar itself. */
export const Grabber = ({ handle, label = 'Потягніть, щоб змінити висоту' }: { handle: ReturnType<typeof useSheet>['handle']; label?: string }) => (
  <div {...handle} role="separator" aria-label={label} className="mx-auto -mt-1 grid h-8 w-full shrink-0 cursor-grab touch-none place-items-center md:hidden">
    <span className="h-1.5 w-11 rounded-full bg-wood/25" />
  </div>
);
