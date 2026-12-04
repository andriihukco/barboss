import { useEffect, useState } from 'react';
import { ready, shoot, shotKey, type Subject } from '../scene/studio';

/** A studio picture of a person or a product. */
export function Shot({ of, className = '' }: { of: Subject; className?: string }) {
  const key = shotKey(of), [, redraw] = useState(''), url = ready(key);
  useEffect(() => { if (!ready(key)) return shoot(of, redraw); }, [key]);
  return url ? <img src={url} alt="" draggable={false} className={`object-contain ${className}`} /> : <span className={className} />;
}
