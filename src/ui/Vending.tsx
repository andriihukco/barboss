import { useState } from 'react';
import { SHOP } from '../game/content';
import { levelOf, type Upgradable } from '../game/upgrades';
import type { Profile } from '../net/store';
import { ShopCabinet, type Cart } from './Shop';
import { Upgrades } from './Upgrades';

/**
 * The vending machine on the street: a cherry cabinet of slots, a cart with plus and minus, one pay button. Everything bought goes to the inventory.
 * A device or a lighter is bought once; sticks and liquid only with their device (owned, or in the same cart). The server checks the same.
 */
export function Vending({ profile, busy, onBuy, onUpgrade, onClose, start = 'goods' }: { profile: Profile; busy: boolean; onBuy: (cart: Cart) => Promise<boolean>; onUpgrade: (item: Upgradable, level: number) => void; onClose: () => void; /** The shelf that opens first. */ start?: 'goods' | 'upgrades' }) {
  const [tab, setTab] = useState(start);
  const shot = (id: string) => { const n = levelOf(profile.gear, id); return n ? `${id}@${n}` : id; };
  const tabs = <div className="grid grid-cols-2 gap-2 px-3 pt-2" role="tablist" aria-label="Полиці автомата">{([['goods', 'Товари'], ['upgrades', 'Покращення']] as const).map(([id, t]) => <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id} className={`chip !min-h-11 justify-center ${tab === id ? '' : 'text-wood'}`} onClick={() => setTab(id)}>{t}</button>)}</div>;
  const have = (id: string) => { const s = SHOP.find((x) => x.id === id); return s ? (s.stock ? profile[s.stock] : profile.bag[id] ?? 0) : 0; };
  const limit = (id: string) => (SHOP.find((x) => x.id === id)?.gear ? (have(id) > 0 ? 0 : 1) : 9);
  const lock = (id: string, cart: Cart) => {
    const s = SHOP.find((x) => x.id === id);
    if (s?.gear && have(id) > 0) return 'Уже є в інвентарі';
    if (s?.needs && !have(s.needs) && !cart[s.needs]) return `Спершу ${SHOP.find((x) => x.id === s.needs)?.name ?? 'пристрій'}`;
    return null;
  };
  return <ShopCabinet cab={{ title: 'Автомат', theme: 'vend', brand: 'BARBOSS', status: 'Напої, снеки, курильне', tag: 'A', empty: 'Тут забирають покупки', foot: 'Усе куплене лежить в інвентарі. Пийте, їжте й куріть звідти. Куріння шкодить вашому здоров’ю', have, limit, lock, shot, tabs, panel: tab === 'upgrades' ? <Upgrades profile={profile} busy={busy} onUpgrade={onUpgrade} /> : undefined }} goods={SHOP} profile={profile} busy={busy} onBuy={onBuy} onClose={onClose} />;
}
