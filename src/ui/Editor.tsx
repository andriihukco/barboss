import { WEAR, unpaid } from '../game/wear';
import { nickProblem } from '../game/names';
import type { Profile } from '../net/store';
import { randomNick } from '../game/nickname';
import { Nick } from './Nick';
import { petNameOk, type Appearance } from '../models/look';
import { useState } from 'react';
import { Builder } from './Builder';
import { Companion } from './Companion';
import { Grabber, useSheet } from './Sheet';
import { PassportFields, ProfileFields } from './ProfileFields';
import type { Passport, ProfileDetails } from '../models/profile';

export function Editor({ look, profile, details, passport, onPassport, onDetailsChange, busy, onBuy, onChange, onDone, onBack, doneLabel = 'Готово', startProfile = false }: { look: Appearance; profile: Profile; details: ProfileDetails; passport: Passport; onPassport: (p: Passport) => void; onDetailsChange: (details: ProfileDetails) => void; busy: boolean; onBuy: (item: string) => void; onChange: (a: Appearance) => void; onDone: () => void; onBack: () => void; doneLabel?: string; /** Opens on the «Профіль» tab: age, hobbies, bio and links. */ startProfile?: boolean }) {
  const { owned } = profile, item = unpaid(look, owned), cost = item ? WEAR[item] : null, sheet = useSheet([46, 70, 92], 1), [part, setPart] = useState<'hero' | 'pet'>('hero');
  return (
    <section style={innerWidth < 768 ? sheet.style : undefined} className="panel absolute z-10 flex flex-col gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 inset-x-0 bottom-0 !rounded-b-none !rounded-t-3xl md:inset-x-auto md:right-5 md:top-5 md:bottom-5 md:!h-auto md:w-[410px] md:!rounded-3xl md:p-4">
      <Grabber handle={sheet.handle} />
      <header className="flex items-center gap-2">
        <button className="hud-key shrink-0" aria-label="Назад" onClick={onBack}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
        <h2 className="text-xl font-black">{startProfile ? 'Профіль' : 'Вигляд героя'}</h2>
      </header>
      <Nick value={look.name} onChange={(name) => onChange({ ...look, name })} dice={() => onChange({ ...look, name: randomNick() })} />
      <div className="scroll-y flex min-h-0 flex-1 flex-col gap-3">
        <div className="grid grid-cols-2 gap-1.5" role="tablist" aria-label="Що змінити">
          {([['hero', 'Герой'], ['pet', 'Друг']] as const).map(([id, t]) => <button key={id} role="tab" aria-selected={part === id} aria-pressed={part === id} className="chip !min-h-11 justify-center" onClick={() => setPart(id)}>{t}</button>)}
        </div>
        {part === 'hero'
          ? <Builder look={look} owned={owned} onChange={onChange} startTab={startProfile ? 'Профіль' : undefined} extra={{ label: 'Профіль', node: <div className="grid gap-5"><PassportFields passport={passport} onChange={onPassport} /><ProfileFields details={details} onChange={onDetailsChange} /></div> }} />
          : <div className="grid gap-3 pr-1"><Companion look={look} owned={owned} onChange={onChange} /></div>}
      </div>
      <p className="flex justify-between text-sm font-extrabold"><span>{profile.wallet} ₴</span><span>Аура: {profile.aura}</span></p>
      {item && cost ? <button className="btn btn-primary" disabled={busy || profile.wallet < cost.price || profile.aura < (cost.aura ?? 0)} onClick={() => onBuy(item)}>{profile.aura < (cost.aura ?? 0) ? `Потрібна аура ${cost.aura}` : profile.wallet < cost.price ? `Не вистачає ${cost.price - profile.wallet} ₴` : `Купити за ${cost.price} ₴`}</button>
        : <button className="btn btn-primary" disabled={busy || !!nickProblem(look.name) || !petNameOk(look)} onClick={onDone}>{doneLabel}</button>}
    </section>
  );
}
