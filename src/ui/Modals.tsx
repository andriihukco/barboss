import { useEffect, type ReactNode } from 'react';
import { Grabber, useSheet } from './Sheet';

/** The full-screen frame: dark wood facets, a way back, and a body that scrolls. `max` is the widest the content may grow; `bare` drops the cream panel so the content draws its own. */
/** `footer` stays at the bottom while the rest scrolls; it pads its own safe area. */
export function Screen({ title, onClose, children, max = 560, bare, z = 30, footer }: { title: string; onClose: () => void; children: ReactNode; max?: number; bare?: boolean; z?: 30 | 40; footer?: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className={`screen absolute inset-0 ${z === 40 ? 'z-40' : 'z-30'} flex flex-col text-cream`}>
      <header className="flex items-center gap-2 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button className="hud-key !text-wood" aria-label="Назад" onClick={onClose}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
        <h2 className="screen-title text-xl font-black">{title}</h2>
      </header>
      <div className="scroll-y grid min-h-0 flex-1 content-start px-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:[align-content:safe_center]">
        {bare ? <div className="mx-auto w-full" style={{ maxWidth: max }}>{children}</div> : <div className="panel mx-auto w-full p-4 text-wood" style={{ maxWidth: max }}>{children}</div>}
      </div>
      {footer}
    </div>
  );
}

/**
 * A phone gets a bottom sheet you can drag (up for more room, down to close); a computer gets a dialog.
 * `screen` is for games: the whole screen, with a way back.
 */
export function Modal({ title, onClose, children, side, screen, max, bare, footer }: { title: string; onClose: () => void; children: ReactNode; side?: boolean; screen?: boolean; max?: number; bare?: boolean; footer?: ReactNode }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onClose]);
  const sheet = useSheet([62, 94], 0, onClose, 'maxHeight');
  if (screen) return <Screen title={title} onClose={onClose} max={max} bare={bare} footer={footer}>{children}</Screen>;
  return (
    <div className={`absolute inset-0 z-30 flex ${side ? 'pointer-events-none items-end justify-center md:items-center md:justify-end md:p-5' : 'items-end justify-center bg-black/45 md:items-center md:p-2'}`} onPointerDown={(e) => { if (!side && e.target === e.currentTarget) onClose(); }}>
      <section role="dialog" aria-label={title} style={innerWidth < 768 ? sheet.style : undefined} className="panel pointer-events-auto flex w-full max-w-[430px] flex-col !rounded-b-none !rounded-t-3xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 md:max-h-[84dvh] md:!rounded-3xl md:pt-4">
        <Grabber handle={sheet.handle} />
        <header className="mb-3 flex items-center justify-between"><h2 className="text-xl font-black">{title}</h2><button className="chip" onClick={onClose}>Закрити</button></header>
        <div className="scroll-y min-h-0 flex-1">{children}</div>
        {footer && <div className="shrink-0 border-t border-wood/15 pt-3">{footer}</div>}
      </section>
    </div>
  );
}
