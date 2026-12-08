import type { Carried } from '../game/bag';
import { carried } from '../game/bag';
import type { Profile } from '../net/store';
import { Modal } from './Modals';
import { Poly } from './Icons';
import { Shot } from './Shot';

/** The whole pocket: what the player bought and kept for later. Press a thing to use it. */
export function Inventory({ profile, busy, onUse, onPhone, onClose }: { profile: Profile; busy: boolean; onUse: (c: Carried) => void; onPhone: () => void; onClose: () => void }) {
  const items = carried(profile);
  return (
    <Modal title="Інвентар" onClose={onClose}>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-black/20 bg-white/60 p-3"><span className="block text-xs font-black uppercase tracking-wide opacity-60">Гаманець</span><b className="text-xl">{profile.wallet.toLocaleString('uk-UA')} ₴</b></div>
        <button className="flex items-center gap-2 rounded-2xl border border-black/20 bg-white/60 p-3 text-left enabled:hover:bg-white" onClick={onPhone} aria-label="Телефон"><Poly name="phone" size={34} /><span><b className="block">Телефон</b><span className="text-xs opacity-70">Здоров’я, звук, друзі</span></span></button>
      </div>
      {items.length === 0
        ? <div className="inv-empty"><Poly name="bag" size={96} /><b className="text-lg">Інвентар порожній</b><p className="text-sm opacity-75">Усе куплене лежить тут, поки не знадобиться.</p>
          <ul><li><Poly name="glass" size={28} />Напої й снеки в автоматі надворі</li><li><Poly name="heart" size={28} />Ліки в аптеці</li><li><Poly name="person" size={28} />Корм у зоомагазині біля парку</li></ul></div>
        : <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {items.map((c) => (
            <li key={c.id}>
              <button className="relative flex h-full w-full flex-col items-center rounded-2xl border border-black/20 bg-white/60 p-2 text-center enabled:hover:bg-white enabled:active:translate-y-px disabled:opacity-80" disabled={busy || c.kind === 'pet' || c.kind === 'gear'} aria-label={`${c.name}: ${c.count}`} onClick={() => onUse(c)}>
                <Shot of={{ goods: c.shot }} className="h-20 w-full" />
                <span className="absolute right-1 top-1 rounded-full bg-cherry px-1.5 text-xs font-black text-white">{c.count}</span>
                <b className="mt-1 leading-tight">{c.name}</b>
                <span className="min-h-8 text-[11px] leading-tight opacity-70">{c.note}</span>
                {c.verb && <span className="btn btn-primary mt-1 w-full !min-h-9 !text-sm">{c.verb}</span>}
              </button>
            </li>
          ))}
        </ul>}
      <p className="mt-3 text-sm">Одяг: {profile.owned.length ? `придбано ${profile.owned.length}` : 'нічого не придбано'}. Змінити вигляд можна в телефоні.</p>
    </Modal>
  );
}
