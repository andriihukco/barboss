import { SHOP } from '../game/content';
import { CIGCASE_BASE, DESIGNS, MAX_LEVEL, UPGRADABLE, UPGRADE_NAME, levelOf, upgradePrice, type Upgradable } from '../game/upgrades';
import type { Profile } from '../net/store';
import { Shot } from './Shot';

/**
 * The vending machine's second shelf: every smoking thing with the design it would get next, and one button each. Looks only.
 * The pack of cigarettes needs nothing; a device or a lighter has to be bought first. The server checks the same.
 */
export function Upgrades({ profile, busy, onUpgrade }: { profile: Profile; busy: boolean; onUpgrade: (item: Upgradable, level: number) => void }) {
  return (
    <ul className="vend-shelf grid grid-cols-2 gap-x-3 gap-y-2 p-3 md:grid-cols-3" aria-label="Покращення">
      {UPGRADABLE.map((id) => {
        const level = levelOf(profile.gear, id), top = level >= MAX_LEVEL, next = top ? level : level + 1;
        const owned = id === 'cigcase' || (profile.bag[id] ?? 0) > 0, price = upgradePrice(id === 'cigcase' ? CIGCASE_BASE : SHOP.find((s) => s.id === id)!.price, next), short = price - profile.wallet;
        const label = top ? 'Найвищий рівень' : !owned ? 'Спершу купіть' : short > 0 ? `Бракує ${short} ₴` : `Покращити ${price} ₴`;
        return (
          <li key={id} className="vend-slot">
            {/* Keyed: a Shot does not retake its picture when its subject changes in place. */}
            <Shot key={next} of={{ goods: `${id}@${next}` }} className="h-24 w-full md:h-28" />
            <b className="mt-1 text-[13px] leading-tight">{UPGRADE_NAME[id]}</b>
            <span className="text-xs font-bold">Рівень {level} з {MAX_LEVEL}: {DESIGNS[level]}</span>
            <span className="text-xs opacity-80">{top ? 'Усі дизайни ваші' : `Далі: ${DESIGNS[next]}`}</span>
            <button type="button" className="btn btn-primary mt-1 w-full !min-h-11 whitespace-nowrap !px-1 !text-[13px]" disabled={busy || top || !owned || short > 0} aria-label={`${UPGRADE_NAME[id]}: ${label}`} onClick={() => onUpgrade(id, next)}>{label}</button>
          </li>
        );
      })}
    </ul>
  );
}
