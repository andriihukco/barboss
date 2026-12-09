import { useId, useState, type ReactNode } from 'react';
import type { Profile } from '../net/store';
import { Modal } from './Modals';
import { Shot } from './Shot';

export interface ShopGood { id: string; name: string; note: string; price: number }
export type Cart = Record<string, number>;
export const MAX_EACH = 9;

/** The sum of a cart, in hryvnias, and how many things are in it. */
export const cartTotal = (goods: ShopGood[], cart: Cart) => goods.reduce((t, g) => t + g.price * (cart[g.id] ?? 0), 0);
export const cartCount = (cart: Cart) => Object.values(cart).reduce((t, n) => t + n, 0);

/** Minus, the number and plus: the fast way to add up. Each button is 44 px. */
export function Stepper({ n, name, disabled, onChange, max = MAX_EACH }: { n: number; name: string; disabled?: boolean; onChange: (n: number) => void; max?: number }) {
  return (
    <div className="qty" role="group" aria-label={name}>
      <button type="button" aria-label={`Менше ${name}`} disabled={disabled || n <= 0} onClick={() => onChange(n - 1)}>−</button>
      <output aria-live="polite" data-on={n > 0}>{n}</output>
      <button type="button" aria-label={`Більше ${name}`} disabled={disabled || n >= max} onClick={() => onChange(n + 1)}>+</button>
    </div>
  );
}

const payLabel = (total: number, count: number, wallet: number, busy: boolean) => (busy ? 'Оплата…' : count === 0 ? 'Оберіть товар' : total > wallet ? `Бракує ${total - wallet} ₴` : `Сплатити ${total} ₴`);

const CartLines = ({ goods, cart }: { goods: ShopGood[]; cart: Cart }) => <>{goods.filter((g) => cart[g.id]).map((g) => <li key={g.id}><span>{g.name} × {cart[g.id]}</span><b>{g.price * cart[g.id]} ₴</b></li>)}</>;

/** Total, a line for every chosen thing, and the one primary action: pay. Everything bought goes to the inventory. */
export function PayPanel({ goods, cart, wallet, busy, onPay, onClear, children }: { goods: ShopGood[]; cart: Cart; wallet: number; busy: boolean; onPay: () => void; onClear: () => void; children?: ReactNode }) {
  const total = cartTotal(goods, cart), count = cartCount(cart);
  return (
    <aside className="shop-pay" aria-label="Кошик">
      <div className="shop-pay-head"><b>Кошик</b><span aria-live="polite">{count > 0 ? `${count} шт.` : 'порожній'}</span></div>
      <ul className="shop-lines">
        {count === 0 ? <li className="shop-empty">Натисніть «+» біля товару</li> : <CartLines goods={goods} cart={cart} />}
      </ul>
      <div className="shop-wallet"><span>У гаманці</span><b>{wallet} ₴</b></div>
      <button className="btn btn-primary w-full !min-h-12 !text-base" disabled={busy || count === 0 || total > wallet} onClick={onPay}>{payLabel(total, count, wallet, busy)}</button>
      {count > 0 && <button className="btn btn-ghost mt-2 w-full" disabled={busy} onClick={onClear}>Очистити</button>}
      {children}
    </aside>
  );
}

/** The pay panel of a phone: fixed under the shelf, one row, and the cart lines open on demand. `bought` says the last payment went through; `start` is for stories only. */
export function PayBar({ goods, cart, wallet, busy, bought, start = false, onPay, onClear }: { goods: ShopGood[]; cart: Cart; wallet: number; busy: boolean; bought?: boolean; start?: boolean; onPay: () => void; onClear: () => void }) {
  const total = cartTotal(goods, cart), count = cartCount(cart), [open, setOpen] = useState(start), id = useId();
  if (open && count === 0) setOpen(false);
  return (
    <div className="shop-bar" role="region" aria-label="Оплата">
      <div className="shop-bar-card">
        {open && <div id={id} className="shop-bar-cart">
          <ul className="shop-lines"><CartLines goods={goods} cart={cart} /></ul>
          <button type="button" className="chip" disabled={busy} onClick={onClear}>Очистити кошик</button>
        </div>}
        <div className="shop-bar-row">
          <button type="button" className="shop-bar-sum" aria-expanded={open} aria-controls={open ? id : undefined} disabled={count === 0} onClick={() => setOpen((o) => !o)}>
            <span><b aria-live="polite">{count > 0 ? `${count} шт. · ${total} ₴` : bought ? 'Покупка в інвентарі' : 'Кошик порожній'}</b><small>У гаманці {wallet} ₴</small></span>
            {count > 0 && <span className="shop-bar-more">{open ? 'Сховати' : 'Кошик'}</span>}
          </button>
          <button type="button" className="btn btn-primary shop-cta" disabled={busy || count === 0 || total > wallet} onClick={onPay}>{payLabel(total, count, wallet, busy)}</button>
        </div>
      </div>
    </div>
  );
}

/** The cart logic shared by both shops: the choice, the payment, and what was bought last. */
export function useCart(goods: ShopGood[], profile: Profile, busy: boolean, onPay: (cart: Cart) => Promise<boolean>) {
  const [cart, setCart] = useState<Cart>({}), [bought, setBought] = useState<{ ids: string[]; n: number } | null>(null);
  const set = (id: string, n: number) => setCart((c) => { const k = { ...c, [id]: Math.max(0, Math.min(MAX_EACH, n)) }; if (!k[id]) delete k[id]; return k; });
  const pay = () => { const sent = cart; if (busy || cartCount(sent) === 0 || cartTotal(goods, sent) > profile.wallet) return; void onPay(sent).then((ok) => { if (ok) { setBought({ ids: Object.keys(sent), n: Date.now() }); setCart({}); } }); };
  return { cart, set, pay, clear: () => setCart({}), bought };
}

/** `limit`: how many of a thing may go in the cart (a device is bought once); `lock`: why it cannot be bought yet, given the cart. */
export interface Cabinet { title: string; theme: 'vend' | 'pharma'; brand: string; status: string; tag: string; foot: string; empty: string; have: (id: string) => number; limit?: (id: string) => number; lock?: (id: string, cart: Cart) => string | null; /** The picture of a thing, when it is not simply its id. */ shot?: (id: string) => string; /** Tabs under the sign; `panel`, when set, takes the place of the shelf and the cart (which is kept). */ tabs?: ReactNode; panel?: ReactNode }

/** The full-screen shop, one frame for the vending machine and the pharmacy: a cabinet of slots with a price tag and plus and minus each, the cart beside it (a bar fixed under it on a narrow or low screen), and a tray where the purchase drops. */
export function ShopCabinet({ cab, goods, profile, busy, onBuy, onClose }: { cab: Cabinet; goods: ShopGood[]; profile: Profile; busy: boolean; onBuy: (cart: Cart) => Promise<boolean>; onClose: () => void }) {
  const { cart, set, pay, clear, bought } = useCart(goods, profile, busy, onBuy);
  return (
    <Modal screen bare max={1040} title={cab.title} onClose={onClose} footer={cab.panel ? undefined : <PayBar goods={goods} cart={cart} wallet={profile.wallet} busy={busy} bought={!!bought} onPay={pay} onClear={clear} />}>
      <div className={`vend ${cab.theme === 'pharma' ? 'pharma' : ''}`}>
        <div className="vend-top"><b>{cab.brand}</b><span className="vend-wallet">{cab.status}</span></div>
        {cab.tabs}
        {cab.panel ?? <div className="vend-body">
          <div>
            <div className={`vend-shelf grid grid-cols-2 gap-x-3 gap-y-2 p-3 ${goods.length % 4 === 0 ? 'xl:grid-cols-4' : 'md:grid-cols-3 xl:grid-cols-4'}`}>
              {goods.map((g, i) => { const max = cab.limit?.(g.id) ?? MAX_EACH, lock = cab.lock?.(g.id, cart) ?? null; return (
                <div key={g.id} className="vend-slot" data-on={!!cart[g.id]}>
                  <button className="group w-full" aria-label={`Додати ${g.name}, ${g.price} ₴`} disabled={busy || !!lock || (cart[g.id] ?? 0) >= max} onClick={() => set(g.id, (cart[g.id] ?? 0) + 1)}>
                    <Shot of={{ goods: cab.shot?.(g.id) ?? g.id }} className="h-24 w-full transition-transform group-hover:scale-105 group-active:translate-y-1 md:h-28" />
                  </button>
                  <span className="vend-tag"><span>{cab.tag}{i + 1}</span><span>{g.price} ₴</span></span>
                  <b className="mt-1 text-[13px] leading-tight">{g.name}</b><span className="text-xs opacity-80">{g.note}</span>
                  <span className="text-xs font-bold">{lock ?? (cab.have(g.id) > 0 ? `В інвентарі ${cab.have(g.id)}` : '\u00a0')}</span>
                  <Stepper n={cart[g.id] ?? 0} name={g.name} disabled={busy || !!lock} max={max} onChange={(n) => set(g.id, n)} />
                </div>
              ); })}
            </div>
            <div className="vend-tray" aria-live="polite">{bought ? <span key={bought.n} className="drop flex gap-1">{bought.ids.slice(0, 4).map((id) => <Shot key={id} of={{ goods: id }} className="size-16" />)}</span> : <span className="text-xs font-bold opacity-70">{cab.empty}</span>}</div>
          </div>
          <PayPanel goods={goods} cart={cart} wallet={profile.wallet} busy={busy} onPay={pay} onClear={clear} />
        </div>}
      </div>
      <p className="vend-note">{cab.foot}</p>
    </Modal>
  );
}
