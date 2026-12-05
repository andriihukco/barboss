import { useState, type ReactNode } from 'react';
import { WEAR, freeFirst, has, randomOwned } from '../game/wear';
import { THEME } from '../game/theme';
import { BEARDS, CLOTHES, EXTRAS, GLASSES, HAIR, HAIR_COLORS, HATS, LAYERED, NEW_YEAR, OUTERS, OUTFITS, SKIN, type Appearance, type Gender } from '../models/look';
import { Companion } from './Companion';
import { Dice } from './Nick';
import { Shot } from './Shot';

type Colour = 'skin' | 'hairColor' | 'topColor' | 'layerColor' | 'bottomColor' | 'shoeColor' | 'outerColor';
export type Choice = 'outfit' | 'outer' | 'hair' | 'hat' | 'glasses' | 'beard' | 'extra';
type Options = readonly (readonly [string, string])[];
const TABS = ['Людина', 'Волосся', 'Одяг', 'Дрібниці', 'Улюбленець'] as const;
const GENDERS: [Gender, string][] = [['female', 'Жінка'], ['male', 'Чоловік']];

export const Group = ({ title, children }: { title: string; children: ReactNode }) => <div><h3 className="mb-1.5 text-sm font-extrabold">{title}</h3><div className="flex flex-wrap gap-2">{children}</div></div>;
const Lock = () => <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>;

/** One choice, shown on the player's own figure. A locked one is only shown: it has to be bought first. */
export function Pick({ look, field, id, label, owned, onChange, locked = false }: { look: Appearance; field: Choice; id: string; label: string; owned: readonly string[]; onChange: (a: Appearance) => void; locked?: boolean }) {
  const fresh = field === 'outfit' ? { topColor: '', layerColor: '', bottomColor: '', shoeColor: '' } : {}, on = look[field] === id, paid = !has(owned, `${field}:${id}`);
  return (
    <button className="pick" aria-pressed={on} disabled={locked && paid} title={locked && paid ? 'Купити можна в грі' : undefined} onClick={() => onChange({ ...look, [field]: id, ...fresh })}>
      <Shot of={{ look: { ...look, [field]: id, ...(on ? {} : fresh), ...(field === 'hair' ? { hat: '' } : {}) }, frame: field === 'outfit' || field === 'outer' ? 'outfit' : 'head' }} className={field === 'outfit' || field === 'outer' ? 'h-32 w-full' : 'h-20 w-full'} />
      <span>{label}</span>
      {paid && <b className="price inline-flex items-center justify-center gap-1">{locked && <Lock />}{WEAR[`${field}:${id}`].price} ₴{WEAR[`${field}:${id}`].aura ? ` ★${WEAR[`${field}:${id}`].aura}` : ''}</b>}
    </button>
  );
}

/** Gender, a new random look, and (when asked) the way to every detail. */
export function LookBar({ look, owned, onChange, onDetail, detail }: { look: Appearance; owned: readonly string[]; onChange: (a: Appearance) => void; onDetail?: () => void; detail?: boolean }) {
  const [spin, setSpin] = useState(0), roll = (g: Gender) => { setSpin((n) => n + 1); onChange({ ...randomOwned(owned, look.name, g), pet: look.pet }); };
  return (
    <div className="grid grid-cols-[1fr_1fr_auto] gap-2" role="group" aria-label="Герой">
      {GENDERS.map(([g, t]) => <button key={g} className="chip !min-h-11" aria-pressed={look.gender === g} onClick={() => look.gender !== g && roll(g)}>{t}</button>)}
      <button className="btn btn-ghost !min-h-11 !w-12 !px-0 text-cherry" aria-label="Інший вигляд" title="Інший вигляд" onClick={() => roll(look.gender)}><span key={spin} className="inline-block motion-safe:animate-[spin_0.45s_ease-out]"><Dice /></span></button>
      {onDetail && <button className="btn btn-ghost col-span-3 !min-h-11" aria-pressed={detail} onClick={onDetail}>{detail ? 'Лише готові образи' : 'Змінити деталі'}</button>}
    </div>
  );
}

/** The ready outfits, free first. Height never changes with an outfit: the rig fits every body to one size. */
export function Suits({ look, owned, onChange, lockPaid }: { look: Appearance; owned: readonly string[]; onChange: (a: Appearance) => void; lockPaid?: boolean }) {
  return <div className="grid grid-cols-3 gap-2" role="group" aria-label="Образи">{freeFirst('outfit', OUTFITS[look.gender], owned).map(([id, label]) => <Pick key={id} look={look} field="outfit" id={id} label={label} owned={owned} onChange={onChange} locked={lockPaid} />)}</div>;
}

/** Every look option in one place: tabs, paid things last, colours, pet. `extra` adds one more tab (the editor puts the profile there). */
export function Builder({ look, owned, onChange, lockPaid = false, extra }: { look: Appearance; owned: readonly string[]; onChange: (a: Appearance) => void; lockPaid?: boolean; extra?: { label: string; node: ReactNode } }) {
  const [tab, setTab] = useState<string>('Людина');
  const colours = (title: string, key: Colour, list: readonly string[]) => {
    const sorted = [...list].sort((a, b) => Number(!has(owned, `colour:${a}`)) - Number(!has(owned, `colour:${b}`)));
    return (
      <Group title={title}>
        {!['skin', 'hairColor'].includes(key) && <button className="chip" aria-pressed={!look[key]} onClick={() => onChange({ ...look, [key]: '' })}>Як є</button>}
        {sorted.map((c) => { const own = has(owned, `colour:${c}`), blocked = lockPaid && !own; return <button key={c} disabled={blocked} aria-label={`${title}: ${c}${own ? '' : `, ${WEAR[`colour:${c}`].price} ₴`}`} aria-pressed={look[key] === c} className="swatch" style={{ background: c, ...(own ? {} : { outline: '2px dashed #b3123d', outlineOffset: 1, opacity: blocked ? 0.55 : 1 }) }} title={own ? undefined : `${WEAR[`colour:${c}`].price} ₴`} onClick={() => onChange({ ...look, [key]: c })} />; })}
      </Group>
    );
  };
  const choices = (title: string, key: Choice, list: Options) => (
    <div><h3 className="mb-1.5 text-sm font-extrabold">{title}</h3><div className="grid grid-cols-3 gap-2">{freeFirst(key, list.filter(([id]) => !NEW_YEAR.has(`${key}:${id}`) || THEME.christmas || owned.includes(`${key}:${id}`) || look[key] === id), owned).map(([id, label]) => <Pick key={id} look={look} field={key} id={id} label={label} owned={owned} onChange={onChange} locked={lockPaid} />)}</div></div>
  );
  const tabs = extra ? [...TABS, extra.label] : [...TABS];
  return (
    <>
      <LookBar look={look} owned={owned} onChange={onChange} />
      <div className="strip -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist">{tabs.map((t) => <button key={t} role="tab" aria-selected={t === tab} aria-pressed={t === tab} className="chip shrink-0 whitespace-nowrap !px-3" onClick={() => setTab(t)}>{t}</button>)}</div>
      <div className="space-y-4 pr-1">
        {tab === 'Людина' && colours('Шкіра', 'skin', SKIN)}
        {tab === 'Волосся' && <>{choices('Зачіска', 'hair', HAIR)}{colours('Колір', 'hairColor', HAIR_COLORS)}{choices('Борода й вуса', 'beard', BEARDS)}</>}
        {tab === 'Одяг' && <>{choices('Вбрання', 'outfit', OUTFITS[look.gender])}{colours('Верх', 'topColor', CLOTHES)}{LAYERED.has(look.outfit) && colours('Верхній шар', 'layerColor', CLOTHES)}{colours('Низ', 'bottomColor', CLOTHES)}{colours('Взуття', 'shoeColor', CLOTHES)}{choices('Верхній одяг: куртка, плащ, пуховик', 'outer', OUTERS)}{look.outer && colours('Колір верхнього одягу', 'outerColor', CLOTHES)}</>}
        {tab === 'Дрібниці' && <>{choices('Головний убір', 'hat', HATS)}{choices('Окуляри', 'glasses', GLASSES)}{choices('Прикраси', 'extra', EXTRAS)}</>}
        {tab === 'Улюбленець' && <Companion look={look} owned={owned} onChange={onChange} />}
        {extra && tab === extra.label && extra.node}
      </div>
    </>
  );
}
