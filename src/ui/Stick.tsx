import { useRef, useState } from 'react';

const R = 44;
/** Thumb joystick for phones. Half a push walks, a full push runs. */
export function Stick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const [at, setAt] = useState({ x: 0, y: 0 }), base = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    const b = base.current!.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, k = Math.min(1, R / (Math.hypot(x, y) || 1));
    setAt({ x: x * k, y: y * k }); onMove((x * k) / R, (-y * k) / R);
  };
  const stop = () => { setAt({ x: 0, y: 0 }); onMove(0, 0); };
  return (
    <div ref={base} className="stick" aria-hidden onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e); }} onPointerUp={stop} onPointerCancel={stop}>
      <span style={{ transform: `translate(${at.x}px, ${at.y}px)` }} />
    </div>
  );
}
