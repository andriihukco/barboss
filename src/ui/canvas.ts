import { useEffect, useRef, type RefObject } from 'react';

/** How a table lies on the screen: from table units to picture points. */
export interface View { m: DOMMatrix; /** Points per table unit. */ k: number; turned: boolean; w: number; h: number }

/**
 * A table of w by h units that always fills its place. With `turn` a long table lies along the longer side of the screen,
 * and `flip` shows it from the opposite end. `draw` runs on every frame with the table's own units.
 */
export function useTable(w: number, h: number, { turn = false, flip = false }: { turn?: boolean; flip?: boolean }, draw: (c: CanvasRenderingContext2D, v: View, dt: number) => void) {
  const ref: RefObject<HTMLCanvasElement | null> = useRef(null), frame = useRef(draw), view = useRef<View | null>(null);
  frame.current = draw;
  useEffect(() => {
    const el = ref.current!, c = el.getContext('2d')!, box = el.parentElement!;
    let raf = 0, last = 0;
    const fit = () => {
      const dpr = Math.min(2, devicePixelRatio || 1), W = Math.max(1, Math.round(box.clientWidth * dpr)), H = Math.max(1, Math.round(box.clientHeight * dpr)), turned = turn && W > H !== w > h, k = Math.min(W / (turned ? h : w), H / (turned ? w : h));
      el.width = W; el.height = H;
      view.current = { m: new DOMMatrix().translate(W / 2, H / 2).rotate((turned ? 90 : 0) + (flip ? 180 : 0)).scale(k).translate(-w / 2, -h / 2), k, turned, w: W, h: H };
    };
    const watch = new ResizeObserver(fit); watch.observe(box); fit();
    const loop = (t: number) => {
      const v = view.current!, dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, v.w, v.h); c.setTransform(v.m);
      frame.current(c, v, dt); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); };
  }, [w, h, turn, flip]);
  /** The place on the table under the pointer. */
  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const el = ref.current!, r = el.getBoundingClientRect(), p = view.current!.m.inverse().transformPoint({ x: ((e.clientX - r.left) / r.width) * el.width, y: ((e.clientY - r.top) / r.height) * el.height });
    return [p.x, p.y];
  };
  return { ref, at, view };
}

/** Paints something once for each size and then only copies it. */
export function painted(w: number, h: number, paint: (c: CanvasRenderingContext2D, k: number) => void) {
  let key = 0, pic: HTMLCanvasElement | null = null;
  return (c: CanvasRenderingContext2D, k: number) => {
    if (!pic || key !== k) { pic = document.createElement('canvas'); pic.width = Math.ceil(w * k); pic.height = Math.ceil(h * k); const p = pic.getContext('2d')!; p.scale(k, k); paint(p, k); key = k; }
    c.drawImage(pic, 0, 0, w, h);
  };
}
export const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
export const wood = (c: CanvasRenderingContext2D, w: number, h: number, r: number, from: string, to: string) => {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, from); g.addColorStop(0.5, to); g.addColorStop(1, from);
  c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h, r); c.fill(); c.save(); c.clip();
  // Grain.
  for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(${i % 3 ? '20,8,2' : '255,205,150'},${0.03 + (i % 5) * 0.012})`; c.lineWidth = 0.3 + (i % 4) * 0.25; const y = (i / 90) * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + Math.sin(i * 2.1) * 3, w * 0.7, y + Math.cos(i * 1.3) * 3, w, y); c.stroke(); }
  c.restore();
};
