import { MEDICINE } from '../game/content';
import type { Profile } from '../net/store';
import { ShopCabinet, type Cart } from './Shop';

/** The pharmacy: a green cabinet of medicines in the same frame as the vending machine, with the health in the top bar. Bought medicine goes to the inventory. */
export function Pharmacy({ profile, health, busy, onBuy, onClose }: { profile: Profile; health: number; busy: boolean; onBuy: (cart: Cart) => Promise<boolean>; onClose: () => void }) {
  return <ShopCabinet cab={{ title: 'Аптека', theme: 'pharma', brand: 'АПТЕКА', status: `Здоров’я ${Math.round(health)} зі 100`, tag: '№', empty: 'Тут забирають ліки', foot: 'Ліки лежать в інвентарі. Приймайте, коли треба.', have: (id) => profile.bag[id] ?? 0 }} goods={MEDICINE} profile={profile} busy={busy} onBuy={onBuy} onClose={onClose} />;
}
