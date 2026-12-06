import { useState } from 'react';
import { PET_FOOD, type PetFood } from '../game/content';
import type { Profile } from '../net/store';
import { Modal } from './Modals';
import { Shot } from './Shot';

/** The zoo shop by the park: pet food, paid for on the server. `start` is for stories only. */
export function Zoo({ profile, onBuy, onClose, start = 'idle' }: { profile: Profile; onBuy: (item: PetFood) => Promise<void>; onClose: () => void; start?: 'idle' | 'working' | 'failed' }) {
  const [phase, setPhase] = useState<'idle' | 'working' | 'failed'>(start), [said, setSaid] = useState(start === 'failed' ? 'Не вистачає гривень' : '');
  const buy = (item: PetFood) => {
    setPhase('working'); setSaid('');
    onBuy(item).then(() => setPhase('idle'), (e: Error) => { setPhase('failed'); setSaid(e.message); });
  };
  return (
    <Modal title="Зоомагазин" onClose={onClose}>
      <p className="mb-2 text-[13px] text-wood/75">Корм для вуличного кота і вашого друга. Одна порція на одне годування.</p>
      {PET_FOOD.map((f) => (
        <div key={f.id} className="flex items-center gap-3 border-b border-wood/10 py-2 last:border-0">
          <Shot of={{ goods: f.id }} className="size-18 shrink-0" />
          <div className="min-w-0 flex-1"><b>{f.name}</b><div className="text-[13px] text-wood/75">{f.note}</div></div>
          <button className="btn btn-primary shrink-0" aria-label={`${f.name}, ${f.price} ₴`} disabled={phase === 'working' || profile.wallet < f.price} onClick={() => buy(f)}>{phase === 'working' ? '…' : `${f.price} ₴`}</button>
        </div>
      ))}
      {phase === 'failed' && <p role="alert" className="mt-2 rounded-xl bg-wood p-2 text-center text-sm font-extrabold text-cream">{said}</p>}
      <p className="mt-3 text-center font-bold" aria-live="polite">Корму в сумці: {profile.pet_food}. У гаманці {profile.wallet} ₴</p>
    </Modal>
  );
}
