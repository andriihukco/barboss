import { useEffect, useState } from 'react';
import type { Appearance } from '../models/look';
import type { Passport as Details, ProfileDetails } from '../models/profile';
import { Passport } from './Passport';

export type Beat = 'lore' | 'id' | 'drink' | 'save';
const LORE = [
  'Вітаю в BarBoss! Це бар, де всі живі: люди, музика й вечори до ранку.',
  'Наливай коктейлі, співай караоке, грай у кубики. Гроші тут вигадані, а друзі справжні.',
  'Є одне правило: заходять лише з 18 років. Покажи посвідчення?',
];

/** The barman greets a new guest: a short story of the place, a look at the ID card, a free first cocktail, and a hint to save the hero. */
export function Welcome({ look, passport, details, beat = 'lore', drinking = false, onDrink, onSave, onDone }: {
  look: Appearance; passport: Details; details: Pick<ProfileDetails, 'hobbies'>; beat?: Beat; drinking?: boolean;
  onDrink: () => void; onSave: () => void; onDone: () => void;
}) {
  const [now, setNow] = useState<Beat>(beat), [line, setLine] = useState(0);
  useEffect(() => setNow(beat), [beat]);
  const last = line === LORE.length - 1;
  return (
    <aside role="dialog" aria-label="Бармен Панас" aria-live="polite" className="panel absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 mx-auto grid max-w-[460px] gap-3 p-4 md:inset-x-auto md:bottom-8 md:left-1/2 md:w-[460px] md:-translate-x-1/2">
      <header className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-full bg-wood text-sm font-black text-gold" aria-hidden>П</span><div className="leading-tight"><b>Панас</b><div className="text-xs font-bold text-wood/65">Бармен</div></div></header>
      {now === 'lore' && <>
        <p className="min-h-[4.5rem] text-base font-bold leading-snug">{LORE[line]}</p>
        <button className="btn btn-primary !min-h-12" onClick={() => (last ? setNow('id') : setLine(line + 1))}>{last ? 'Показати посвідчення' : 'Далі'}</button>
      </>}
      {now === 'id' && <>
        <p className="text-base font-bold leading-snug">{passport.age && passport.city ? `Так-так, ${look.name}… ${passport.age} років, ${passport.city}. Усе чесно, тобі є 18.` : `Так-так, ${look.name}… Тобі є 18, це головне. Решту посвідчення допишеш, коли буде час.`}</p>
        <Passport look={look} passport={passport} details={details} />
        <button className="btn btn-primary !min-h-12" onClick={() => { setNow('drink'); onDrink(); }}>Дякую, Панасе</button>
      </>}
      {now === 'drink' && <>
        <p className="text-base font-bold leading-snug">Тримай «Три вишні» за рахунок закладу. Перший коктейль завжди безкоштовний.</p>
        <button className="btn btn-primary !min-h-12" disabled={drinking} onClick={() => setNow('save')}>{drinking ? 'Смакуємо…' : 'Смачного!'}</button>
      </>}
      {now === 'save' && <>
        <p className="text-base font-bold leading-snug">І порада: додай пошту, щоб герой і гривні не зникли, коли змінюєш пристрій.</p>
        <div className="grid grid-cols-2 gap-2"><button className="btn btn-ghost !min-h-12" onClick={onDone}>Пізніше</button><button className="btn btn-primary !min-h-12" onClick={onSave}>Зберегти героя</button></div>
      </>}
    </aside>
  );
}
