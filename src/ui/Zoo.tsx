import { useState } from 'react';
import { PET_FOOD, type PetFood } from '../game/content';
import type { Profile } from '../net/store';
import { Modal } from './Modals';
import { Shot } from './Shot';

type Phase = 'idle' | 'working' | 'failed' | 'done';

/** The zoo shop by the park: choose the food, then buy it with the one button fixed at the bottom; paid for on the server. `start` is for stories only. */
export function Zoo({ profile, onBuy, onClose, start = 'idle' }: { profile: Profile; onBuy: (item: PetFood) => Promise<void>; onClose: () => void; start?: Phase }) {
  const [phase, setPhase] = useState<Phase>(start), [said, setSaid] = useState(start === 'failed' ? 'Покупка не пройшла. Спробуйте ще раз' : '');
  const [picked, setPicked] = useState(PET_FOOD[0].id), item = PET_FOOD.find((f) => f.id === picked) ?? PET_FOOD[0], short = item.price - profile.wallet;
  const buy = () => {
    setPhase('working'); setSaid('');
    onBuy(item).then(() => setPhase('done'), (e: Error) => { setPhase('failed'); setSaid(e.message); });
  };
  const foot = (
    <div className="grid gap-2">
      {phase === 'failed' && <p role="alert" className="rounded-xl bg-wood p-2 text-center text-sm font-extrabold text-cream">{said}</p>}
      <p className="text-center text-sm font-bold" aria-live="polite">{phase === 'done' ? 'Куплено. ' : ''}Корму в сумці: {profile.pet_food}. У гаманці {profile.wallet} ₴</p>
      <button type="button" className="btn btn-primary shop-cta" disabled={phase === 'working' || short > 0} onClick={buy}>{phase === 'working' ? 'Оплата…' : short > 0 ? `Бракує ${short} ₴` : `Купити за ${item.price} ₴`}</button>
    </div>
  );
  return (
    <Modal title="Зоомагазин" onClose={onClose} footer={foot}>
      <p className="mb-2 text-[13px] text-wood/75">Корм для вуличного кота і вашого друга. Одна порція на одне годування.</p>
      <div role="radiogroup" aria-label="Корм" className="grid gap-2 pb-2">
        {PET_FOOD.map((f) => (
          <label key={f.id} data-on={f.id === picked} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl p-2 ring-1 ring-inset ring-wood/15 hover:bg-cream-2 active:translate-y-0.5 data-[on=true]:bg-cream-2 data-[on=true]:ring-2 data-[on=true]:ring-wood">
            <input type="radio" name="pet-food" className="size-5 shrink-0 accent-cherry" checked={f.id === picked} disabled={phase === 'working'} onChange={() => { setPicked(f.id); setPhase('idle'); }} />
            <Shot of={{ goods: f.id }} className="size-14 shrink-0" />
            <span className="min-w-0 flex-1"><b className="block">{f.name}</b><span className="block text-[13px] text-wood/75">{f.note}</span></span>
            <b className="shrink-0 tabular-nums">{f.price} ₴</b>
          </label>
        ))}
      </div>
    </Modal>
  );
}
