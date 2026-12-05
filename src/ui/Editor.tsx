import { useState } from 'react';
import { WEAR, has, randomOwned, unpaid } from '../game/wear';
import { nickProblem } from '../game/names';
import type { Profile } from '../net/store';
import { randomNick } from '../game/nickname';
import { Nick } from './Nick';
import { BEARDS, CLOTHES, EXTRAS, GLASSES, HAIR, HAIR_COLORS, HATS, LAYERED, OUTFITS, SKIN, type Appearance, type Gender } from '../models/look';
import { Companion } from './Companion';
import { Shot } from './Shot';
import { Grabber, useSheet } from './Sheet';
import { ProfileFields } from './ProfileFields';
import type { ProfileDetails } from '../models/profile';

type Colour = 'skin' | 'hairColor' | 'topColor' | 'layerColor' | 'bottomColor' | 'shoeColor';
type Choice = 'outfit' | 'hair' | 'hat' | 'glasses' | 'beard' | 'extra';
const TABS = ['Людина', 'Волосся', 'Одяг', 'Дрібниці', 'Улюбленець', 'Профіль'] as const;

export function Editor({ look, profile, details, onDetailsChange, busy, onBuy, onChange, onDone, onBack, doneLabel = 'Готово' }: { look: Appearance; profile: Profile; details: ProfileDetails; onDetailsChange: (details: ProfileDetails) => void; busy: boolean; onBuy: (item: string) => void; onChange: (a: Appearance) => void; onDone: () => void; onBack: () => void; doneLabel?: string }) {
  const { owned } = profile, item = unpaid(look, owned), cost = item ? WEAR[item] : null;
  const [tab, setTab] = useState<(typeof TABS)[number]>('Людина'), sheet = useSheet([46, 70, 92], 1);
  const colours = (title: string, key: Colour, list: readonly string[]) => (
    <Group title={title}>
      {!['skin', 'hairColor'].includes(key) && <button className="chip" aria-pressed={!look[key]} onClick={() => onChange({ ...look, [key]: '' })}>Як є</button>}
      {list.map((c) => <button key={c} aria-label={`${title}: ${c}${has(owned, `colour:${c}`) ? '' : `, ${WEAR[`colour:${c}`].price} ₴`}`} aria-pressed={look[key] === c} className="swatch" style={{ background: c, ...(has(owned, `colour:${c}`) ? {} : { outline: '2px dashed #b3123d', outlineOffset: 1 }) }} title={has(owned, `colour:${c}`) ? undefined : `${WEAR[`colour:${c}`].price} ₴`} onClick={() => onChange({ ...look, [key]: c })} />)}
    </Group>
  );
  const choices = (title: string, key: Choice, list: readonly (readonly [string, string])[]) => (
    <div><h3 className="mb-1.5 text-sm font-extrabold">{title}</h3><div className="grid grid-cols-3 gap-2">{list.map(([id, label]) => <Pick key={id} look={look} field={key} id={id} label={label} owned={owned} onChange={onChange} />)}</div></div>
  );
  return (
    <section style={innerWidth < 768 ? sheet.style : undefined} className="panel absolute z-10 flex flex-col gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 inset-x-0 bottom-0 !rounded-b-none !rounded-t-3xl md:inset-x-auto md:right-5 md:top-5 md:bottom-5 md:!h-auto md:w-[410px] md:!rounded-3xl md:p-4">
      <Grabber handle={sheet.handle} />
      <header className="flex items-center gap-2">
        <button className="hud-key shrink-0" aria-label="Назад" onClick={onBack}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
        <h2 className="text-xl font-black">Вигляд героя</h2>
      </header>
      <Nick value={look.name} onChange={(name) => onChange({ ...look, name })} dice={() => onChange({ ...look, name: randomNick() })} />
      <div className="strip -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist">{TABS.map((t) => <button key={t} role="tab" aria-selected={t === tab} aria-pressed={t === tab} className="chip shrink-0 whitespace-nowrap !px-3" onClick={() => setTab(t)}>{t}</button>)}</div>
      <div className="scroll-y flex-1 space-y-4 pr-1">
        {tab === 'Людина' && <>
          <Group title="Стать">{([['female', 'Жінка'], ['male', 'Чоловік']] as [Gender, string][]).map(([g, t]) => <button key={g} className="chip" aria-pressed={look.gender === g} onClick={() => look.gender !== g && onChange({ ...randomOwned(owned, look.name, g), pet: look.pet })}>{t}</button>)}</Group>
          {colours('Шкіра', 'skin', SKIN)}
        </>}
        {tab === 'Волосся' && <>{choices('Зачіска', 'hair', HAIR)}{colours('Колір', 'hairColor', HAIR_COLORS)}{choices('Борода й вуса', 'beard', BEARDS)}</>}
        {tab === 'Одяг' && <>{choices('Вбрання', 'outfit', OUTFITS[look.gender])}{colours('Верх', 'topColor', CLOTHES)}{LAYERED.has(look.outfit) && colours('Верхній шар', 'layerColor', CLOTHES)}{colours('Низ', 'bottomColor', CLOTHES)}{colours('Взуття', 'shoeColor', CLOTHES)}</>}
        {tab === 'Улюбленець' && <Companion look={look} owned={owned} onChange={onChange} />}
        {tab === 'Дрібниці' && <>{choices('Головний убір', 'hat', HATS)}{choices('Окуляри', 'glasses', GLASSES)}{choices('Прикраси', 'extra', EXTRAS)}</>}
        {tab === 'Профіль' && <ProfileFields details={details} onChange={onDetailsChange} />}
      </div>
      <p className="flex justify-between text-sm font-extrabold"><span>{profile.wallet} ₴</span><span>Аура: {profile.aura}</span></p>
      {item && cost ? <button className="btn btn-primary" disabled={busy || profile.wallet < cost.price || profile.aura < (cost.aura ?? 0)} onClick={() => onBuy(item)}>{profile.aura < (cost.aura ?? 0) ? `Потрібна аура ${cost.aura}` : profile.wallet < cost.price ? `Не вистачає ${cost.price - profile.wallet} ₴` : `Купити за ${cost.price} ₴`}</button>
        : <button className="btn btn-primary" disabled={busy || !!nickProblem(look.name)} onClick={onDone}>{doneLabel}</button>}
    </section>
  );
}
/** One choice, shown on the player's own figure. */
export function Pick({ look, field, id, label, owned, onChange }: { look: Appearance; field: Choice; id: string; label: string; owned: readonly string[]; onChange: (a: Appearance) => void }) {
  const fresh = field === 'outfit' ? { topColor: '', layerColor: '', bottomColor: '', shoeColor: '' } : {}, on = look[field] === id;
  // A hat covers the hair, so hair is shown without it.
  return (
    <button className="pick" aria-pressed={on} onClick={() => onChange({ ...look, [field]: id, ...fresh })}>
      <Shot of={{ look: { ...look, [field]: id, ...(on ? {} : fresh), ...(field === 'hair' ? { hat: '' } : {}) }, frame: field === 'outfit' ? 'outfit' : 'head' }} className={field === 'outfit' ? 'h-32 w-full' : 'h-20 w-full'} />
      <span>{label}</span>
      {!has(owned, `${field}:${id}`) && <b className="price">{WEAR[`${field}:${id}`].price} ₴{WEAR[`${field}:${id}`].aura ? ` ★${WEAR[`${field}:${id}`].aura}` : ''}</b>}
    </button>
  );
}
const Group = ({ title, children }: { title: string; children: React.ReactNode }) => <div><h3 className="mb-1.5 text-sm font-extrabold">{title}</h3><div className="flex flex-wrap gap-2">{children}</div></div>;
