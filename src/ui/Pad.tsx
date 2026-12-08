import { useEffect, useRef } from 'react';
import { Poly, type PolyName } from './Icons';
import './pad.css';

/** One round game button: a short caption under the disc, the full words for screen readers. */
export interface PadAct { label: string; name?: string; icon: PolyName; run: () => void; disabled?: boolean; off?: boolean }

const KEYS = ['KeyF', 'KeyR', 'KeyG'], CAPS = ['F', 'R', 'G'];

/**
 * Thumb buttons for what the hand holds, low on the right like a shooter's fire button: one big main action, up to two smaller ones in an arc.
 * Keys F, R and G press them in order; `keys` is off while a menu or chat has the keyboard.
 */
export function Pad({ label, main, acts = [], busy = false, keys = true }: { label: string; main: PadAct; acts?: PadAct[]; busy?: boolean; keys?: boolean }) {
  const all = [main, ...acts.slice(0, 2)];
  const live = useRef(all); live.current = all;
  useEffect(() => {
    if (!keys) return;
    const f = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.('input,textarea,select')) return;
      const a = live.current[KEYS.indexOf(e.code)];
      if (a && !a.disabled && !busy) { e.preventDefault(); a.run(); }
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [keys, busy]);
  return (
    <div className="pad" role="group" aria-label={label} aria-busy={busy}>
      {all.map((a, i) => (
        <button key={a.label} type="button" className={`pad-btn ${i === 0 ? 'pad-main' : i === 1 ? 'pad-a' : 'pad-b'}`} aria-label={a.name ?? a.label} aria-keyshortcuts={CAPS[i]} disabled={busy || a.disabled} onClick={a.run}>
          <i className="pad-disc"><Poly name={a.icon} size={i === 0 ? 44 : 30} />{a.off && <i className="pad-off" aria-hidden />}<kbd aria-hidden>{CAPS[i]}</kbd></i>
          <span>{a.label}</span>
        </button>
      ))}
    </div>
  );
}
