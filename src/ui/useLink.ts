import { useEffect, useRef, useState } from 'react';
import type { Link } from '../net/link';

/** What the player is told: `offline` is their own network, `lost` is the line to the bar. */
export type LinkState = 'lost' | 'offline' | 'back' | 'expired' | 'blocked';

/** A break shorter than this is not shown: the line came back before anybody could notice. */
const BLIP = 1000, BACK = 2500;

/** Turns the line's own state into what is on the screen, and null while there is nothing to say. */
export function useLink(link: Link): LinkState | null {
  const [state, setState] = useState<LinkState | null>(null), told = useRef(false);
  useEffect(() => {
    if (link === 'on') {
      if (!told.current) return setState(null);
      told.current = false; setState('back');
      const t = setTimeout(() => setState(null), BACK);
      return () => clearTimeout(t);
    }
    if (link !== 'lost') return setState(link);
    const show = () => { told.current = true; setState(navigator.onLine ? 'lost' : 'offline'); }, net = () => { if (told.current) show(); };
    const t = setTimeout(show, BLIP);
    addEventListener('online', net); addEventListener('offline', net);
    return () => { clearTimeout(t); removeEventListener('online', net); removeEventListener('offline', net); };
  }, [link]);
  return state;
}
