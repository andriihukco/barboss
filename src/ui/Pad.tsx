import { useEffect, useRef, useState } from 'react';
import { Poly, type PolyName } from './Icons';
import './pad.css';

/**
 * One round game button: a short caption under the disc, the full words for screen readers. With `hold` it is pressed and held (a long
 * drag on a cigarette): `hold(true)` on press, `hold(false)` on letting go; `run` is not used then.
 */
export interface PadAct { label: string; name?: string; icon: PolyName; run: () => void; hold?: (on: boolean) => void; disabled?: boolean; off?: boolean }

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
  /** Which button is held down now (a hold button only), so it looks pressed for as long as it is. */
  const [held, setHeld] = useState(-1);
  const press = (i: number, on: boolean) => { const a = live.current[i]; if (!a?.hold) return; setHeld(on ? i : -1); a.hold(on); };
  useEffect(() => {
    if (!keys) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.('input,textarea,select')) return;
      const i = KEYS[side].indexOf(e.code), a = live.current[i];
      if (a && !a.disabled && !busy) { e.preventDefault(); if (a.hold) press(i, true); else a.run(); }
    };
    const up = (e: KeyboardEvent) => { const i = KEYS[side].indexOf(e.code); if (i >= 0 && live.current[i]?.hold) press(i, false); };
    addEventListener('keydown', down); addEventListener('keyup', up); return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); };
  }, [keys, busy, side]);
  return (
    <div className="pad" data-side={side} role="group" aria-label={label} aria-busy={busy}>
      {all.map((a, i) => (
        <button key={a.label} type="button" className={`pad-btn ${i === 0 ? 'pad-main' : i === 1 ? 'pad-a' : 'pad-b'}`} aria-label={a.name ?? a.label} aria-keyshortcuts={CAPS[side][i]} aria-pressed={a.hold ? held === i : undefined} data-held={held === i || undefined}
          disabled={(busy && held !== i) || a.disabled}
          onClick={(e) => { if (!a.hold) return a.run(); if (e.detail === 0) { press(i, true); setTimeout(() => press(i, false), 120); } }}
          onPointerDown={a.hold ? (e) => { e.currentTarget.setPointerCapture(e.pointerId); press(i, true); } : undefined}
          onPointerUp={a.hold ? () => press(i, false) : undefined} onPointerCancel={a.hold ? () => press(i, false) : undefined}
          onContextMenu={a.hold ? (e) => e.preventDefault() : undefined}>
          <i className="pad-disc"><Poly name={a.icon} size={i === 0 ? 44 : 30} />{a.off && <i className="pad-off" aria-hidden />}<kbd aria-hidden>{CAPS[side][i]}</kbd></i>
          <span>{a.label}</span>
        </button>
      ))}
    </div>
  );
}
