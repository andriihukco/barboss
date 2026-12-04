import { useEffect, useState, type ReactNode } from 'react';
import { BASES, COCKTAILS, GARNISHES, MEDICINE, MIXERS, SHOP, TOP_UPS, type Cocktail, type Medicine, type Reward } from '../game/content';
import { judgeMix, type Mix } from '../game/logic';
import type { Profile } from '../net/store';
import type { Order } from '../scene/crowd';
import { Shot } from './Shot';
import { Grabber, useSheet } from './Sheet';

/**
 * A phone gets a bottom sheet you can drag (up for more room, down to close); a computer gets a dialog.
 * `screen` is for games: the whole screen, with a way back.
 */
export function Modal({ title, onClose, children, side, screen }: { title: string; onClose: () => void; children: ReactNode; side?: boolean; screen?: boolean }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onClose]);
  const sheet = useSheet([62, 94], 0, onClose, 'maxHeight');
  if (screen) return (
    <div className="absolute inset-0 z-30 flex flex-col bg-gradient-to-b from-[#2b1a14] to-[#150e0b] text-cream">
      <header className="flex items-center gap-2 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button className="hud-key !text-wood" aria-label="Назад" onClick={onClose}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
        <h2 className="text-xl font-black">{title}</h2>
      </header>
      <div className="scroll-y grid min-h-0 flex-1 content-start px-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:content-center"><div className="panel mx-auto w-full max-w-[560px] p-4 text-wood">{children}</div></div>
    </div>
  );
  return (
    <div className={`absolute inset-0 z-30 flex ${side ? 'pointer-events-none items-end justify-center md:items-center md:justify-end md:p-5' : 'items-end justify-center bg-black/45 md:items-center md:p-2'}`} onPointerDown={(e) => { if (!side && e.target === e.currentTarget) onClose(); }}>
      <section role="dialog" aria-label={title} style={innerWidth < 768 ? sheet.style : undefined} className="panel pointer-events-auto flex w-full max-w-[430px] flex-col !rounded-b-none !rounded-t-3xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 md:max-h-[84dvh] md:!rounded-3xl md:pt-4">
        <Grabber handle={sheet.handle} />
        <header className="mb-3 flex items-center justify-between"><h2 className="text-xl font-black">{title}</h2><button className="chip" onClick={onClose}>Закрити</button></header>
        <div className="scroll-y min-h-0 flex-1">{children}</div>
      </section>
    </div>
  );
}

const Row = ({ id, name, note, price, disabled, onBuy }: { id: string; name: string; note: string; price: number; disabled: boolean; onBuy: () => void }) => (
  <div className="flex items-center gap-3 border-b border-wood/10 py-2 last:border-0">
    <Shot of={{ goods: id }} className="size-18 shrink-0" />
    <div className="min-w-0 flex-1"><b>{name}</b><div className="text-[13px] text-wood/75">{note}</div></div>
    <button className="btn btn-primary shrink-0" disabled={disabled} onClick={onBuy}>{price} ₴</button>
  </div>
);

export const DrinkMenu = ({ profile, busy, title, onBuy, onClose }: { profile: Profile; busy: boolean; title: string; onBuy: (c: Cocktail) => void; onClose: () => void }) => (
  <Modal title={title} onClose={onClose}>{COCKTAILS.map((c) => <Row key={c.id} id={c.id} name={c.name} note={`${c.base}, ${c.mixer.toLowerCase()}, ${c.garnish.toLowerCase()}`} price={c.price} disabled={busy || profile.wallet < c.price} onBuy={() => onBuy(c)} />)}</Modal>
);

/** The vending machine on the street: pick from the shelf, take it from the tray. */
export function Vending({ profile, busy, onBuy, onClose }: { profile: Profile; busy: boolean; onBuy: (id: string) => Promise<boolean>; onClose: () => void }) {
  const [fell, setFell] = useState<{ id: string; n: number } | null>(null);
  return (
    <Modal title="Автомат" onClose={onClose}>
      <div className="rounded-2xl bg-gradient-to-b from-[#8f2038] to-[#5a1022] p-3 shadow-[inset_0_2px_0_rgba(255,255,255,0.25)]">
        <div className="shelf grid grid-cols-2 gap-x-2 rounded-xl p-2">
          {SHOP.map((s, i) => (
            <button key={s.id} aria-label={`${s.name}, ${s.price} ₴`} disabled={busy || profile.wallet < s.price} onClick={() => void onBuy(s.id).then((ok) => ok && setFell({ id: s.id, n: Date.now() }))} className="group flex flex-col items-center text-center text-cream disabled:opacity-50">
              <Shot of={{ goods: s.id }} className="h-24 w-full transition-transform group-hover:scale-105 group-active:translate-y-1" />
              <span className="flex w-full items-center justify-between rounded-sm bg-cream px-2 py-0.5 text-sm font-black text-wood"><span>A{i + 1}</span><span>{s.price} ₴</span></span>
              <b className="mt-1 text-[13px] leading-tight">{s.name}</b><span className="mb-2 text-xs text-cream/80">{s.note}</span>
            </button>
          ))}
        </div>
        <div className="mt-2 grid h-20 place-items-center overflow-hidden rounded-lg bg-black/70 shadow-[inset_0_6px_12px_#000]" aria-live="polite">{fell ? <span key={fell.n} className="drop"><Shot of={{ goods: fell.id }} className="size-18" /></span> : <span className="text-xs font-bold text-cream/70">Тут забирають покупки</span>}</div>
      </div>
      <p className="mt-3 text-center font-bold">У гаманці {profile.wallet} ₴</p>
      <p className="mt-2 rounded-xl bg-wood p-3 text-center text-sm font-extrabold text-cream">Куріння шкодить вашому здоров’ю</p>
    </Modal>
  );
}

export const Pharmacy = ({ profile, health, busy, onBuy, onClose }: { profile: Profile; health: number; busy: boolean; onBuy: (m: Medicine) => void; onClose: () => void }) => (
  <Modal title="Аптека" onClose={onClose}>
    {MEDICINE.map((m) => <Row key={m.id} id={m.id} name={m.name} note={m.note} price={m.price} disabled={busy || profile.wallet < m.price} onBuy={() => onBuy(m)} />)}
    <p className="mt-3 text-center font-bold">Здоров’я {Math.round(health)} зі 100. У гаманці {profile.wallet} ₴</p>
  </Modal>
);

/** The cash machine never asks for card or wallet details: those belong on the payment service's own page. */
export function Atm({ profile, busy, test, onPay, onClose }: { profile: Profile; busy: boolean; test: boolean; onPay: (amount: number) => void; onClose: () => void }) {
  const [amount, setAmount] = useState(TOP_UPS[0]), [how, setHow] = useState('Картка');
  return (
    <Modal title="ПублічнийБанк" onClose={onClose}>
      <div className="mb-3 rounded-xl bg-[#17803f] px-3 py-2 text-center font-black text-white shadow-[inset_0_-3px_0_#f6c431]">ПублічнийБанк · Банкомат</div>
      <p className="mb-3 font-bold">У гаманці {profile.wallet} ₴</p>
      <div className="mb-3 flex flex-wrap gap-1.5">{TOP_UPS.map((n) => <button key={n} className="chip" aria-pressed={n === amount} onClick={() => setAmount(n)}>{n} ₴</button>)}</div>
      <div className="mb-4 flex flex-wrap gap-1.5">{['Картка', 'Криптовалюта'].map((h) => <button key={h} className="chip" aria-pressed={h === how} onClick={() => setHow(h)}>{h}</button>)}</div>
      <button className="btn w-full !bg-[#17803f] text-white disabled:!bg-[#b9c9bf]" disabled={busy || !test} onClick={() => onPay(amount)}>Поповнити на {amount} ₴</button>
      <p className="mt-3 text-center text-sm font-bold text-wood/75">{test ? 'Тестовий режим: справжні гроші не списуються' : 'Оплату ще не підключено'}</p>
    </Modal>
  );
}

const EMPTY: Mix = { base: null, mixer: null, garnish: null };
export function Shift({ orders, onShake, onServe, onClose }: { orders: Order[]; onShake: () => void; onServe: (o: Order, r: Reward | null) => void; onClose: () => void }) {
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
      {!order ? <p className="py-6 text-center font-bold">Поки що замовлень немає. Гості думають…</p> : <>
        <div className="mb-3 flex flex-wrap gap-1.5">{orders.map((o) => <button key={o.simId} className="chip" aria-pressed={o === order} onClick={() => setId(o.simId)}>{o.name}</button>)}</div>
        <div className="mb-3 rounded-xl bg-cream-2 p-3"><b>«{order.drink.name}»</b>
          {recipe ? <div className="text-sm">{order.drink.base}, {order.drink.mixer.toLowerCase()}, {order.drink.garnish.toLowerCase()}</div> : <button className="ml-3 font-bold text-cherry underline" onClick={() => setRecipe(true)}>Рецепт</button>}
        </div>
        {group('Основа', 'base', BASES)}{group('Наповнювач', 'mixer', MIXERS)}{group('Прикраса', 'garnish', GARNISHES)}
        <button className="btn btn-primary w-full" disabled={!mix.base || !mix.mixer || !mix.garnish} onClick={() => { onShake(); onServe(order, judgeMix(order.drink, mix)); setMix(EMPTY); }}>Змішати й подати</button>
      </>}
    </Modal>
  );
}
