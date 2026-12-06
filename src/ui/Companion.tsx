import { useState } from 'react';
import { THEME } from '../game/theme';
import { WEAR, has } from '../game/wear';
import { NEW_YEAR, PET_NAME, type Appearance } from '../models/look';
import { PETS, PET_COATS, PET_HATS, PET_SCARVES } from '../models/pets';
import { Shot } from './Shot';

type Field = 'petHat' | 'petScarf' | 'petCoat';
const TAB_NAMES = ['Капелюх', 'Шарф', 'Одяг'] as const;
const SECTIONS: [string, Field, readonly (readonly [string, string])[]][] = [['Головний убір друга', 'petHat', PET_HATS], ['Шарф друга', 'petScarf', PET_SCARVES], ['Одяг друга', 'petCoat', PET_COATS]];

const sectionPick = (look: Appearance, owned: readonly string[], lockPaid: boolean, onChange: (a: Appearance) => void, field: Field, list: readonly (readonly [string, string])[]) => (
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
);

/** The name first, then the choice of a dog or a cat. */
export function PetPick({ look, owned = [], onChange, strip = false }: { look: Appearance; owned?: readonly string[]; onChange: (a: Appearance) => void; strip?: boolean }) {
  return (
    <>
      {!strip && <PetName look={look} onChange={onChange} />}
      <div role="group" aria-label="Улюбленець" className={strip ? 'strip -mx-5 flex gap-2 overflow-x-auto px-5 pb-1' : 'grid grid-cols-3 gap-2'}>
        {PETS.map(([id, label]) => (
          <button key={id} className={`pick ${strip ? 'w-24 shrink-0' : ''}`} aria-pressed={look.pet === id} onClick={() => onChange({ ...look, pet: id })}>
            {id ? <Shot of={{ pet: id }} className="h-20 w-full" /> : <span className="grid h-20 place-items-center text-3xl" aria-hidden>–</span>}
            <span>{label}</span>
            {id && !has(owned, `pet:${id}`) && <b className="price">{WEAR[`pet:${id}`].price} ₴</b>}
          </button>
        ))}
      </div>
    </>
  );
}

/** What the friend wears. `tabs` shows one part at a time under tabs that wrap (the sign-up, like the hero's look); without it every part is listed in turn. */
export function PetWearPicker({ look, owned = [], onChange, lockPaid = false, tabs = false }: { look: Appearance; owned?: readonly string[]; onChange: (a: Appearance) => void; lockPaid?: boolean; tabs?: boolean }) {
  const [tab, setTab] = useState(0), shown = tabs ? [SECTIONS[tab]] : SECTIONS;
  return (
    <div className="grid min-w-0 gap-3">
      {tabs && <div className="sticky top-0 z-10 -mx-1 grid grid-cols-3 gap-1.5 bg-cream px-1 py-1.5" role="tablist" aria-label="Що одягнути">{SECTIONS.map(([title], i) => <button key={title} role="tab" aria-selected={i === tab} aria-pressed={i === tab} className="chip !px-2" onClick={() => setTab(i)}>{TAB_NAMES[i]}</button>)}</div>}
      {shown.map(([title, field, list]) => <div key={field}><h3 className="mb-1.5 text-sm font-extrabold">{title}</h3>{sectionPick(look, owned, lockPaid, onChange, field, list)}</div>)}
    </div>
  );
}

/** Choose a dog or a cat to bring along, and what it wears. The clothes are sold one by one, like the hero's. */
export function Companion({ look, owned = [], onChange, strip = false, lockPaid = false }: { look: Appearance; owned?: readonly string[]; onChange: (a: Appearance) => void; strip?: boolean; lockPaid?: boolean }) {
  return (
    <>
      <PetPick look={look} owned={owned} onChange={onChange} strip={strip} />
      {!strip && look.pet && <PetWearPicker look={look} owned={owned} onChange={onChange} lockPaid={lockPaid} />}
    </>
  );
}

/** The pet's name: shown above it in the bar, on its owner's passport and on the player card. */
export function PetName({ look, onChange }: { look: Appearance; onChange: (a: Appearance) => void }) {
  const name = look.petName ?? '', bad = !!name.trim() && !PET_NAME.test(name.trim());
  return (
    <label className="grid gap-1 text-sm font-extrabold">Як звати друга?
      <input className="field" value={name} maxLength={16} autoComplete="off" placeholder="Наприклад, Рекс" aria-invalid={bad} onChange={(e) => onChange({ ...look, petName: e.target.value })} />
      <span className={`text-xs font-semibold ${bad ? 'text-cherry' : 'text-wood/60'}`}>{bad ? 'Тільки літери, пробіл і дефіс, до 16 знаків.' : 'До 16 літер. Це ім’я бачать усі гості.'}</span>
    </label>
  );
}
