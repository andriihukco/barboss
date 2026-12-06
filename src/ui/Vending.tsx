import { SHOP } from '../game/content';
import type { Profile } from '../net/store';
import { ShopCabinet, type Cart } from './Shop';

/** The vending machine on the street: a cherry cabinet of slots, a cart with plus and minus, one pay button. Everything bought goes to the inventory. */
export function Vending({ profile, busy, onBuy, onClose }: { profile: Profile; busy: boolean; onBuy: (cart: Cart) => Promise<boolean>; onClose: () => void }) {
  const have = (id: string) => { const s = SHOP.find((x) => x.id === id); return s ? (s.stock ? profile[s.stock] : profile.bag[id] ?? 0) : 0; };
  return <ShopCabinet cab={{ title: 'Автомат', theme: 'vend', brand: 'BARBOSS', status: 'Напої й снеки', tag: 'A', empty: 'Тут забирають покупки', foot: 'Усе куплене лежить в інвентарі: пийте й їжте звідти. Куріння шкодить вашому здоров’ю', have }} goods={SHOP} profile={profile} busy={busy} onBuy={onBuy} onClose={onClose} />;
}
