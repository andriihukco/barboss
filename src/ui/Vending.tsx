import { useState } from 'react';
import { SHOP } from '../game/content';
import type { Profile } from '../net/store';
import { Modal } from './Modals';
import { Shot } from './Shot';

/** How many of a slot the player already keeps. */
const have = (p: Profile, s: (typeof SHOP)[number]) => (s.stock ? p[s.stock] : p.bag[s.id] ?? 0);

/** The vending machine on the street, full screen: a faceted cherry cabinet, slots with price tags, and a tray where the purchase drops. */
export function Vending({ profile, busy, onBuy, onClose }: { profile: Profile; busy: boolean; onBuy: (id: string) => Promise<boolean>; onClose: () => void }) {
  const [fell, setFell] = useState<{ id: string; n: number } | null>(null);
  return (
    <Modal screen bare max={980} title="Автомат" onClose={onClose}>
      <div className="vend">
        <div className="vend-top"><b>BARBOSS</b><span className="vend-wallet" aria-live="polite">У гаманці {profile.wallet} ₴</span></div>
        <div className="vend-shelf grid grid-cols-2 gap-x-3 gap-y-1 p-3 md:grid-cols-3 lg:grid-cols-4">
          {SHOP.map((s, i) => (
            <button key={s.id} aria-label={`${s.name}, ${s.price} ₴`} disabled={busy || profile.wallet < s.price} onClick={() => void onBuy(s.id).then((ok) => ok && setFell({ id: s.id, n: Date.now() }))} className="vend-slot group">
              <Shot of={{ goods: s.id }} className="h-24 w-full transition-transform group-hover:scale-105 group-active:translate-y-1 md:h-28" />
              <span className="vend-tag"><span>A{i + 1}</span><span>{s.price} ₴</span></span>
              <b className="mt-1 text-[13px] leading-tight">{s.name}</b><span className="text-xs opacity-80">{s.note}</span><span className="mb-2 text-xs font-bold">{have(profile, s) > 0 ? `У інвентарі: ${have(profile, s)}` : '\u00a0'}</span>
            </button>
          ))}
        </div>
        <div className="vend-tray" aria-live="polite">{fell ? <span key={fell.n} className="drop"><Shot of={{ goods: fell.id }} className="size-18" /></span> : <span className="text-xs font-bold opacity-70">Тут забирають покупки</span>}</div>
      </div>
      <p className="vend-note">Покупки лежать в інвентарі, поки не знадобляться. Куріння шкодить вашому здоров’ю</p>
    </Modal>
  );
}
