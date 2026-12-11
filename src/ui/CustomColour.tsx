import { useEffect, useRef, useState } from 'react';

/** Any colour at all: a round rainbow button that opens the system picker. Shows the chosen colour when it is not one of the swatches. */
export function CustomColour({ title, value, active, onPick }: { title: string; value: string; active: boolean; onPick: (hex: string) => void }) {
  const [now, setNow] = useState(value || '#888888'), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { if (value) setNow(value); }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  // The picker reports every step of a drag, and each one builds the figure again: send the last one a moment later.
  const move = (hex: string) => { setNow(hex); clearTimeout(timer.current); timer.current = setTimeout(() => onPick(hex), 120); };
  return (
    <label className="swatch relative block overflow-hidden" aria-label={`${title}: свій колір`} title="Свій колір" aria-pressed={active}
      style={{ background: active ? now : 'conic-gradient(#e0413a, #e0a93b, #5aa05a, #2f8fa8, #6a4a8a, #d8505a, #e0413a)' }}>
      <input type="color" value={now} className="absolute inset-0 size-full cursor-pointer opacity-0" aria-label={`${title}: свій колір`}
        onChange={(e) => move(e.target.value)} onBlur={() => { clearTimeout(timer.current); if (/^#[0-9a-f]{6}$/i.test(now)) onPick(now); }} />
    </label>
  );
}
