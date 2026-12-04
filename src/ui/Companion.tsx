import type { Appearance } from '../models/look';
import { PETS } from '../models/pets';
import { WEAR, has } from '../game/wear';
import { Shot } from './Shot';

/** Choose a dog or a cat to bring along. */
export function Companion({ look, owned = [], onChange, strip = false }: { look: Appearance; owned?: readonly string[]; onChange: (a: Appearance) => void; strip?: boolean }) {
  return (
    <div role="group" aria-label="Улюбленець" className={strip ? 'strip -mx-5 flex gap-2 overflow-x-auto px-5 pb-1' : 'grid grid-cols-3 gap-2'}>
      {PETS.map(([id, label]) => (
        <button key={id} className={`pick ${strip ? 'w-24 shrink-0' : ''}`} aria-pressed={look.pet === id} onClick={() => onChange({ ...look, pet: id })}>
          {id ? <Shot of={{ pet: id }} className="h-20 w-full" /> : <span className="grid h-20 place-items-center text-3xl" aria-hidden>–</span>}
          <span>{label}</span>
          {id && !has(owned, `pet:${id}`) && <b className="price">{WEAR[`pet:${id}`].price} ₴</b>}
        </button>
      ))}
    </div>
  );
}
