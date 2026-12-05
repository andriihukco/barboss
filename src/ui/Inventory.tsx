import type { Carried } from '../game/bag';
import { carried } from '../game/bag';
import type { Profile } from '../net/store';
import { Modal } from './Modals';
import { Shot } from './Shot';

/** The whole pocket: what the player bought and kept for later. Press a thing to use it. */
export function Inventory({ profile, busy, onUse, onClose }: { profile: Profile; busy: boolean; onUse: (c: Carried) => void; onClose: () => void }) {
  const items = carried(profile);
  return (
    <Modal title="Інвентар" onClose={onClose}>
      <p className="mb-3 font-bold">У гаманці {profile.wallet} ₴</p>
      {items.length === 0
        ? <p className="rounded-2xl bg-black/5 p-4 text-center font-semibold">Порожньо. Напої й снеки є в автоматі надворі, ліки в аптеці, корм у зоомагазині біля парку. Все куплене лежить тут, поки не знадобиться.</p>
        : <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {items.map((c) => (
            <li key={c.id}>
              <button className="relative flex h-full w-full flex-col items-center rounded-2xl border border-black/20 bg-white/60 p-2 text-center enabled:hover:bg-white enabled:active:translate-y-px disabled:opacity-80" disabled={busy || c.kind === 'pet'} aria-label={`${c.name}: ${c.count}`} onClick={() => onUse(c)}>
                <Shot of={{ goods: c.shot }} className="h-20 w-full" />
                <span className="absolute right-1 top-1 rounded-full bg-cherry px-1.5 text-xs font-black text-white">{c.count}</span>
                <b className="mt-1 leading-tight">{c.name}</b>
                <span className="min-h-8 text-[11px] leading-tight opacity-70">{c.note}</span>
                {c.verb && <span className="btn btn-primary mt-1 w-full !min-h-9 !text-sm">{c.verb}</span>}
              </button>
            </li>
          ))}
        </ul>}
      <p className="mt-3 text-sm">Одяг: {profile.owned.length ? `придбано ${profile.owned.length}` : 'нічого не придбано'}.</p>
    </Modal>
  );
}
