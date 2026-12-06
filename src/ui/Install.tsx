import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { STEPS, pwa, type Way } from '../net/pwa';

const Plus = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 5v14M5 12h14" /><rect x="3.5" y="3.5" width="17" height="17" rx="4" strokeWidth="2" /></svg>;
const way = () => pwa.way();

/**
 * "Add to home screen", for every kind of device. Where the browser has its own install window (Chrome, Edge, Android) the button opens it;
 * everywhere else it shows the few steps for that system (iPhone and iPad, Mac Safari, a browser inside a messenger). Nothing shows once installed.
 * `children` replaces the button's picture and label (the phone menu uses its own row style via `className`).
 */
export function Install({ className = 'btn btn-ghost !min-h-12 gap-2', label = 'Додати на екран', hint, force, children }: { className?: string; label?: string; hint?: string; /** For stories: pretend this way applies. */ force?: Way; children?: ReactNode }) {
  const live = useSyncExternalStore(pwa.subscribe, way), kind = force ?? live, [open, setOpen] = useState(false);
  if (kind === 'installed' || kind === 'none') return null;
  const press = async () => { if (kind === 'prompt' && (await pwa.prompt())) return; setOpen((o) => !o); };
  const steps = kind === 'prompt' ? STEPS.desktop : STEPS[kind];
  return (
    <div className="grid gap-2">
      <button type="button" className={className} aria-expanded={open} onClick={() => void press()}>{children ?? <><Plus />{label}</>}</button>
      {hint && !open && <p className="text-xs font-semibold text-wood/65">{hint}</p>}
      {open && <ol className="grid gap-1.5 rounded-xl bg-cream-2/70 p-3 text-sm font-semibold">{steps.map((t, i) => <li key={t} className="flex gap-2"><b className="grid size-5 shrink-0 place-items-center rounded bg-wood text-xs text-gold">{i + 1}</b><span>{t}</span></li>)}</ol>}
    </div>
  );
}
