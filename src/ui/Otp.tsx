import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

/**
 * A one-time code as separate cells. Typing moves on by itself, Backspace goes back, a pasted code (or the one iOS and Android offer from the
 * message) fills every cell. `value` is the digits typed so far, at most `length`.
 */
export function Otp({ value, onChange, length = 6, disabled = false, invalid = false, autoFocus = false, label = 'Код з листа' }: { value: string; onChange: (v: string) => void; length?: number; disabled?: boolean; invalid?: boolean; autoFocus?: boolean; label?: string }) {
  const cells = useRef<(HTMLInputElement | null)[]>([]), digits = value.replace(/\D/g, '').slice(0, length);
  useEffect(() => { if (autoFocus) cells.current[0]?.focus(); }, [autoFocus]);
  const focus = (i: number) => cells.current[Math.max(0, Math.min(length - 1, i))]?.focus();
  const put = (i: number, raw: string) => {
    const typed = raw.replace(/\D/g, '');
    if (!typed) return;
    // Several digits at once (a paste, or the code offered above the keyboard): they fill from this cell on.
    const next = (digits.slice(0, i) + typed).slice(0, length);
    onChange(next); focus(next.length >= length ? length - 1 : next.length);
  };
  const key = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') { e.preventDefault(); if (digits[i]) onChange(digits.slice(0, i) + digits.slice(i + 1)); else if (i > 0) { onChange(digits.slice(0, i - 1) + digits.slice(i)); focus(i - 1); } }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); focus(i - 1); } else if (e.key === 'ArrowRight') { e.preventDefault(); focus(i + 1); }
  };
  const paste = (e: ClipboardEvent<HTMLInputElement>) => { e.preventDefault(); onChange(e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)); focus(length - 1); };
  return (
    <div role="group" aria-label={label} className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
      {Array.from({ length }, (_, i) => (
        <input key={i} ref={(el) => { cells.current[i] = el; }} aria-label={`${label}: цифра ${i + 1} з ${length}`} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={i === 0 ? length : 1}
          disabled={disabled} aria-invalid={invalid} value={digits[i] ?? ''} onFocus={(e) => e.target.select()} onPaste={paste} onKeyDown={(e) => key(i, e)} onChange={(e) => put(i, e.target.value)}
          className={`field !min-h-14 !w-full !px-0 text-center text-2xl font-black tabular-nums outline-none ${invalid ? '!border-cherry' : ''} ${digits[i] ? 'bg-white' : ''}`} />
      ))}
    </div>
  );
}
