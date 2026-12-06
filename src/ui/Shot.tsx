import { useEffect, useRef, useState } from 'react';
import { ready, shoot, shotKey, type Subject } from '../scene/studio';

/** A studio picture of a person or a product. It is taken only when the tile comes into view, so a long grid costs nothing until it is scrolled to. */
export function Shot({ of, className = '' }: { of: Subject; className?: string }) {
  const key = shotKey(of), [, redraw] = useState(''), url = ready(key), box = useRef<HTMLSpanElement>(null), [seen, setSeen] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = box.current;
    if (seen || !el) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: '160px' });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  useEffect(() => { if (seen && !ready(key)) return shoot(of, redraw); }, [key, seen]);
  return url ? <img src={url} alt="" draggable={false} className={`object-contain ${className}`} /> : <span ref={box} className={className} />;
}
