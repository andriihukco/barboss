import { useEffect, useRef } from 'react';
import { Poly, type PolyName } from './Icons';
import './pad.css';

/** One round game button: a short caption under the disc, the full words for screen readers. */
export interface PadAct { label: string; name?: string; icon: PolyName; run: () => void; disabled?: boolean; off?: boolean }

/** The right hand's pad (what is smoked) is pressed with F, R and G; the left hand's (the glass) with Z, X and T. */
const KEYS = { right: ['KeyF', 'KeyR', 'KeyG'], left: ['KeyZ', 'KeyX', 'KeyT'] }, CAPS = { right: ['F', 'R', 'G'], left: ['Z', 'X', 'T'] };

/**
 * Thumb buttons for what a hand holds, on that hand's side of the screen: the right hand's low on the right like a shooter's fire button,
 * the left hand's on the left above the joystick. One big main action, up to two smaller ones in an arc.
 * Keys press them in order (F, R, G on the right; Z, X, T on the left); `keys` is off while a menu or chat has the keyboard.
 */
export function Pad({ label, main, acts = [], busy = false, keys = true, side = 'right' }: { label: string; main: PadAct; acts?: PadAct[]; busy?: boolean; keys?: boolean; side?: 'left' | 'right' }) {
  const all = [main, ...acts.slice(0, 2)];
  const live = useRef(all); live.current = all;
  useEffect(() => {
    if (!keys) return;
    const f = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.('input,textarea,select')) return;
      const a = live.current[KEYS[side].indexOf(e.code)];
      if (a && !a.disabled && !busy) { e.preventDefault(); a.run(); }
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [keys, busy, side]);
  return (
    <div className="pad" data-side={side} role="group" aria-label={label} aria-busy={busy}>
      {all.map((a, i) => (
        <button key={a.label} type="button" className={`pad-btn ${i === 0 ? 'pad-main' : i === 1 ? 'pad-a' : 'pad-b'}`} aria-label={a.name ?? a.label} aria-keyshortcuts={CAPS[side][i]} disabled={busy || a.disabled} onClick={a.run}>
          <i className="pad-disc"><Poly name={a.icon} size={i === 0 ? 44 : 30} />{a.off && <i className="pad-off" aria-hidden />}<kbd aria-hidden>{CAPS[side][i]}</kbd></i>
          <span>{a.label}</span>
        </button>
      ))}
    </div>
  );
}
