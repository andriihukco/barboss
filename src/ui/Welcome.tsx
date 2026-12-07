import { useEffect, useState } from 'react';
import type { Appearance } from '../models/look';
import type { Passport as Details, ProfileDetails } from '../models/profile';
import { BARMAN_NAME } from '../game/barman';
import { BARMAN } from '../models/barman';
import { Passport } from './Passport';
import { Shot } from './Shot';

export type Beat = 'lore' | 'id' | 'drink';
const LORE = [
  'Привіт. Це BarBoss, бар, де всі гості справжні. Тут музика, розмови й вечори до ранку.',
  'Тут можна замовити коктейль, заспівати в караоке й зіграти в кубики. Гроші вигадані, люди справжні.',
  'Одне правило. Заходять з 18 років. Покажеш посвідчення?',
];

/** The barman greets a new guest: a short story of the place, a look at the ID card, and a free first cocktail. Saving the hero is asked for on the sign-up, not here. */
export function Welcome({ look, passport, details, beat = 'lore', drinking = false, onDrink, onDone }: {
  look: Appearance; passport: Details; details: Pick<ProfileDetails, 'hobbies'>; beat?: Beat; drinking?: boolean;
  onDrink: () => void; onDone: () => void;
}) {
  const [now, setNow] = useState<Beat>(beat), [line, setLine] = useState(0);
  useEffect(() => setNow(beat), [beat]);
  const last = line === LORE.length - 1;
  return (
    <aside role="dialog" aria-label={`Бармен ${BARMAN_NAME}`} aria-live="polite" className="panel absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 mx-auto grid max-w-[460px] gap-3 p-4 md:inset-x-auto md:bottom-8 md:left-1/2 md:w-[460px] md:-translate-x-1/2">
      <header className="flex items-center gap-2"><span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-wood text-sm font-black text-gold ring-2 ring-gold/60" aria-hidden>П<Shot of={{ look: BARMAN, frame: 'face' }} className="absolute inset-0 h-full w-full" /></span><div className="leading-tight"><b>{BARMAN_NAME}</b><div className="text-xs font-bold text-wood/65">Бармен</div></div></header>
      {now === 'lore' && <>
        <p className="min-h-[4.5rem] text-base font-bold leading-snug">{LORE[line]}</p>
        <button className="btn btn-primary !min-h-12" onClick={() => (last ? setNow('id') : setLine(line + 1))}>{last ? 'Показати посвідчення' : 'Далі'}</button>
      </>}
      {now === 'id' && <>
        <p className="text-base font-bold leading-snug">{passport.age && passport.city ? `${look.name}, ${passport.age} років, ${passport.city}. Усе добре, заходь.` : `${look.name}, тобі є 18, цього досить. Решту допишеш потім.`}</p>
        <Passport look={look} passport={passport} details={details} />
        <button className="btn btn-primary !min-h-12" onClick={() => { setNow('drink'); onDrink(); }}>Дякую</button>
      </>}
      {now === 'drink' && <>
        <p className="text-base font-bold leading-snug">Тримай «Три вишні». Перший коктейль безкоштовний.</p>
        <button className="btn btn-primary !min-h-12" disabled={drinking} onClick={onDone}>{drinking ? 'Смакуємо' : 'Смачного'}</button>
      </>}
    </aside>
  );
}
