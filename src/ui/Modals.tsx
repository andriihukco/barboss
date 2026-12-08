import { useEffect, useState, type ReactNode } from 'react';
import { BASES, GARNISHES, isCocktail, MENU, MIXERS, type Reward } from '../game/content';
import { judgeMix, type Mix } from '../game/logic';
import type { Order } from '../scene/crowd';
import { about, sectionOf } from './menuSections';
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


const EMPTY: Mix = { base: null, mixer: null, garnish: null };
export function Shift({ orders, onShake, onServe, onClose }: { orders: Order[]; onShake: () => void; onServe: (o: Order, mix: Mix, r: Reward | null) => void; onClose: () => void }) {
  const [id, setId] = useState<string | null>(null);
  const [mix, setMix] = useState<Mix>(EMPTY);
  const [recipe, setRecipe] = useState(false);
  const order = orders.find((o) => o.simId === id) ?? orders[0];
  useEffect(() => { setMix(EMPTY); setRecipe(false); }, [order?.simId]);
  const group = (title: string, key: keyof Mix, opts: string[]) => (
    <div className="mb-3"><h3 className="mb-1 text-sm font-extrabold">{title}</h3><div className="flex flex-wrap gap-1.5">{opts.map((o) => <button key={o} className="chip" aria-pressed={mix[key] === o} onClick={() => setMix((m) => ({ ...m, [key]: o }))}>{o}</button>)}</div></div>
  );
  return (
    <Modal title="Ваша зміна" onClose={onClose} side>
      {!order ? <p className="py-6 text-center font-bold">Замовлень поки немає</p> : <>
        <div className="mb-3 flex flex-wrap gap-1.5">{orders.map((o) => <button key={o.simId} className="chip" aria-pressed={o === order} onClick={() => setId(o.simId)}>{o.name}</button>)}</div>
        <div className="mb-3 rounded-xl bg-cream-2 p-3"><b>«{order.drink.name}»</b>
          {isCocktail(order.drink) && (recipe ? <div className="text-sm">{about(order.drink)}</div> : <button className="ml-3 font-bold text-cherry underline" onClick={() => setRecipe(true)}>Рецепт</button>)}
        </div>
        {isCocktail(order.drink)
          ? <>{group('Основа', 'base', BASES)}{group('Наповнювач', 'mixer', MIXERS)}{group('Прикраса', 'garnish', GARNISHES)}</>
          : group(sectionOf(order.drink)[2], 'base', MENU.filter((d) => sectionOf(order.drink)[1].includes(d.kind)).map((d) => d.name))}
        <button className="btn btn-primary w-full" disabled={isCocktail(order.drink) ? !mix.base || !mix.mixer || !mix.garnish : !mix.base} onClick={() => { if (isCocktail(order.drink)) onShake(); onServe(order, mix, judgeMix(order.drink, mix)); setMix(EMPTY); }}>{isCocktail(order.drink) ? 'Змішати й подати' : 'Налити й подати'}</button>
      </>}
    </Modal>
  );
}
