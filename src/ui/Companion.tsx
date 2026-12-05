import { THEME } from '../game/theme';
import { WEAR, has } from '../game/wear';
import { NEW_YEAR, type Appearance } from '../models/look';
import { PETS, PET_COATS, PET_HATS, PET_SCARVES } from '../models/pets';
import { Shot } from './Shot';

type Field = 'petHat' | 'petScarf' | 'petCoat';
const SECTIONS: [string, Field, readonly (readonly [string, string])[]][] = [['Головний убір друга', 'petHat', PET_HATS], ['Шарф друга', 'petScarf', PET_SCARVES], ['Одяг друга', 'petCoat', PET_COATS]];

/** Choose a dog or a cat to bring along, and what it wears. The clothes are sold one by one, like the hero's. */
export function Companion({ look, owned = [], onChange, strip = false, lockPaid = false }: { look: Appearance; owned?: readonly string[]; onChange: (a: Appearance) => void; strip?: boolean; lockPaid?: boolean }) {
  return (
    <>
      <div role="group" aria-label="Улюбленець" className={strip ? 'strip -mx-5 flex gap-2 overflow-x-auto px-5 pb-1' : 'grid grid-cols-3 gap-2'}>
        {PETS.map(([id, label]) => (
          <button key={id} className={`pick ${strip ? 'w-24 shrink-0' : ''}`} aria-pressed={look.pet === id} onClick={() => onChange({ ...look, pet: id })}>
            {id ? <Shot of={{ pet: id }} className="h-20 w-full" /> : <span className="grid h-20 place-items-center text-3xl" aria-hidden>–</span>}
            <span>{label}</span>
            {id && !has(owned, `pet:${id}`) && <b className="price">{WEAR[`pet:${id}`].price} ₴</b>}
          </button>
        ))}
      </div>
      {!strip && look.pet && SECTIONS.map(([title, field, list]) => (
        <div key={field}>
          <h3 className="mb-1.5 text-sm font-extrabold">{title}</h3>
          <div className="grid grid-cols-3 gap-2">
            {list.filter(([id]) => !NEW_YEAR.has(`${field}:${id}`) || THEME.christmas || owned.includes(`${field}:${id}`) || look[field] === id).map(([id, label]) => {
              const key = `${field}:${id}`, paid = !has(owned, key), wear = { hat: look.petHat, scarf: look.petScarf, coat: look.petCoat };
              return (
                <button key={id} className="pick" aria-pressed={look[field] === id} disabled={lockPaid && paid} title={lockPaid && paid ? 'Купити можна в грі' : undefined} onClick={() => onChange({ ...look, [field]: id })}>
                  <Shot of={{ pet: look.pet, wear: { ...wear, [field === 'petHat' ? 'hat' : field === 'petScarf' ? 'scarf' : 'coat']: id } }} className="h-20 w-full" />
                  <span>{label}</span>
                  {paid && <b className="price">{WEAR[key].price} ₴</b>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}
