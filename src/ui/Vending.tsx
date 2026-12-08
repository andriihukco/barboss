import { SHOP } from '../game/content';
import type { Profile } from '../net/store';
import { ShopCabinet, type Cart } from './Shop';

/**
 * The vending machine on the street: a cherry cabinet of slots, a cart with plus and minus, one pay button. Everything bought goes to the inventory.
 * A device or a lighter is bought once; sticks and liquid only with their device (owned, or in the same cart). The server checks the same.
 */
export function Vending({ profile, busy, onBuy, onClose }: { profile: Profile; busy: boolean; onBuy: (cart: Cart) => Promise<boolean>; onClose: () => void }) {
  const have = (id: string) => { const s = SHOP.find((x) => x.id === id); return s ? (s.stock ? profile[s.stock] : profile.bag[id] ?? 0) : 0; };
  const limit = (id: string) => (SHOP.find((x) => x.id === id)?.gear ? (have(id) > 0 ? 0 : 1) : 9);
  const lock = (id: string, cart: Cart) => {
    const s = SHOP.find((x) => x.id === id);
    if (s?.gear && have(id) > 0) return 'Уже є в інвентарі';
    if (s?.needs && !have(s.needs) && !cart[s.needs]) return `Спершу ${SHOP.find((x) => x.id === s.needs)?.name ?? 'пристрій'}`;
    return null;
  };
  return <ShopCabinet cab={{ title: 'Автомат', theme: 'vend', brand: 'BARBOSS', status: 'Напої, снеки, курильне', tag: 'A', empty: 'Тут забирають покупки', foot: 'Усе куплене лежить в інвентарі. Пийте, їжте й куріть звідти. Куріння шкодить вашому здоров’ю', have, limit, lock }} goods={SHOP} profile={profile} busy={busy} onBuy={onBuy} onClose={onClose} />;
}
