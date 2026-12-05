import { useState } from 'react';
import { SHOP } from '../game/content';
import type { Profile } from '../net/store';
import { Modal } from './Modals';
import { Shot } from './Shot';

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
        <div className="sticky bottom-0 mt-2 grid h-20 place-items-center overflow-hidden rounded-lg bg-[#1c0d10] shadow-[inset_0_6px_12px_#000]" aria-live="polite">{fell ? <span key={fell.n} className="drop"><Shot of={{ goods: fell.id }} className="size-18" /></span> : <span className="text-xs font-bold text-cream/70">Тут забирають покупки</span>}</div>
      </div>
      <p className="mt-3 text-center font-bold">У гаманці {profile.wallet} ₴</p>
      <p className="mt-2 rounded-xl bg-wood p-3 text-center text-sm font-extrabold text-cream">Куріння шкодить вашому здоров’ю</p>
    </Modal>
  );
}
