import { useState, type ReactNode } from 'react';
import { STAR_COLOURS, WEAR, freeFirst, has, priceText, randomOwned } from '../game/wear';
import { THEME } from '../game/theme';
import { BEARDS, CLOTHES, EXTRAS, GLASSES, HAIR, HAIR_COLORS, HATS, LAYERED, NEW_YEAR, OUTERS, OUTFITS, SCARVES, SKIN, type Appearance, type Gender } from '../models/look';
import { CustomColour } from './CustomColour';
import { BodyFields } from './BodyFields';
import { Dice } from './Nick';
import { Shot } from './Shot';

type Colour = 'skin' | 'hairColor' | 'topColor' | 'layerColor' | 'bottomColor' | 'shoeColor' | 'outerColor' | 'hatColor';
export type Choice = 'outfit' | 'outer' | 'scarf' | 'hair' | 'hat' | 'glasses' | 'beard' | 'extra';
type Options = readonly (readonly [string, string])[];
const TABS = ['Людина', 'Тіло', 'Волосся', 'Одяг', 'Дрібниці'] as const;
const GENDERS: [Gender, string][] = [['female', 'Жінка'], ['male', 'Чоловік']];

/** Every option is on the screen at once, in a grid or a wrapping row. Nothing slides sideways. */
export const Group = ({ title, children }: { title: string; children: ReactNode }) => <div><h3 className="mb-1.5 text-sm font-extrabold">{title}</h3><div className="flex flex-wrap gap-2">{children}</div></div>;
const Lock = () => <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="butt" strokeLinejoin="miter" aria-hidden><rect x="5" y="11" width="14" height="9" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>;

/** One choice, shown on the player's own figure. A locked one is only shown: it has to be bought first. */
export function Pick({ look, field, id, label, owned, onChange, locked = false, wallet }: { look: Appearance; field: Choice; id: string; label: string; owned: readonly string[]; onChange: (a: Appearance) => void; locked?: boolean; /** When given, a price the player cannot pay is drawn in red. */ wallet?: number }) {
  const fresh = field === 'outfit' ? { topColor: '', layerColor: '', bottomColor: '', shoeColor: '' } : {}, on = look[field] === id, paid = !has(owned, `${field}:${id}`);
  return (
    <button className="pick" aria-pressed={on} disabled={locked && paid} title={locked && paid ? 'Купити можна в грі' : undefined} onClick={() => onChange({ ...look, [field]: id, ...fresh })}>
      <Shot of={{ look: { ...look, [field]: id, ...(on ? {} : fresh), ...(field === 'hair' ? { hat: '' } : {}) }, frame: field === 'outfit' || field === 'outer' ? 'outfit' : 'head' }} className={field === 'outfit' || field === 'outer' ? 'h-32 w-full' : 'h-20 w-full'} />
      <span>{label}</span>
      {paid && <b className={`price inline-flex items-center justify-center gap-1 ${wallet !== undefined && wallet < WEAR[`${field}:${id}`].price ? '!bg-cherry' : ''}`} aria-label={wallet !== undefined && wallet < WEAR[`${field}:${id}`].price ? `${WEAR[`${field}:${id}`].price} ₴, не вистачає гривень` : undefined}>{locked && <Lock />}{WEAR[`${field}:${id}`].price} ₴{WEAR[`${field}:${id}`].aura ? ` ★${WEAR[`${field}:${id}`].aura}` : ''}</b>}
    </button>
  );
}

/** Gender, a new random look, and (when asked) the way to every detail. */
export function LookBar({ look, owned, onChange, onDetail, detail }: { look: Appearance; owned: readonly string[]; onChange: (a: Appearance) => void; onDetail?: () => void; detail?: boolean }) {
  const [spin, setSpin] = useState(0), roll = (g: Gender) => { setSpin((n) => n + 1); onChange({ ...randomOwned(owned, look.name, g), pet: look.pet, petName: look.petName, petHat: look.petHat, petScarf: look.petScarf, petCoat: look.petCoat }); };
  return (
    <div className="grid grid-cols-[1fr_1fr_auto] gap-2" role="group" aria-label="Герой">
      {GENDERS.map(([g, t]) => <button key={g} className="chip !min-h-11" aria-pressed={look.gender === g} onClick={() => look.gender !== g && roll(g)}>{t}</button>)}
      <button className="btn btn-ghost !min-h-11 !w-12 !px-0 text-cherry" aria-label="Інший вигляд" title="Інший вигляд" onClick={() => roll(look.gender)}><span key={spin} className="inline-block motion-safe:animate-[spin_0.45s_ease-out]"><Dice /></span></button>
      {onDetail && <button className="btn btn-ghost col-span-3 !min-h-11" aria-pressed={detail} onClick={onDetail}>{detail ? 'Лише готові образи' : 'Змінити деталі'}</button>}
    </div>
  );
}

/** The ready outfits, free first. Height never changes with an outfit: the rig fits every body to one size. */
export function Suits({ look, owned, onChange, lockPaid, cols = 3, wallet }: { look: Appearance; owned: readonly string[]; onChange: (a: Appearance) => void; lockPaid?: boolean; cols?: 2 | 3; wallet?: number }) {
  return <div className={cols === 2 ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-3 gap-2'} role="group" aria-label="Образи">{freeFirst('outfit', OUTFITS[look.gender], owned).map(([id, label]) => <Pick key={id} look={look} field="outfit" id={id} label={label} owned={owned} onChange={onChange} locked={lockPaid} wallet={wallet} />)}</div>;
}

/** Every look option in one place: four tabs, and under each tab all its options in grids, paid things last. `extra` adds one more tab (the editor puts the profile there). */
export function Builder({ look, owned, onChange, lockPaid = false, extra, startTab, wallet, hideLook = false }: { look: Appearance; owned: readonly string[]; onChange: (a: Appearance) => void; lockPaid?: boolean; extra?: { label: string; node: ReactNode }; /** The tab that opens first, e.g. the profile from the phone. */ startTab?: string; wallet?: number; /** The sign-up shows gender and dice itself. */ hideLook?: boolean }) {
  const [tab, setTab] = useState<string>(startTab ?? 'Людина');
  const colours = (title: string, key: Colour, list: readonly string[]) => {
    const sorted = [...list].sort((a, b) => Number(!has(owned, `colour:${a}`)) - Number(!has(owned, `colour:${b}`)));
    return (
      <Group title={title}>
        {!['skin', 'hairColor'].includes(key) && <button className="chip" aria-pressed={!look[key]} onClick={() => onChange({ ...look, [key]: '' })}>Як є</button>}
        <CustomColour title={title} value={look[key] ?? ''} active={!!look[key] && !list.includes(look[key]!)} onPick={(hex) => onChange({ ...look, [key]: hex })} />
        {sorted.map((c) => { const own = has(owned, `colour:${c}`), blocked = lockPaid && !own; return <button key={c} disabled={blocked} aria-label={`${title}: ${c}${own ? '' : `, ${priceText(`colour:${c}`)}`}`} aria-pressed={look[key] === c} className="swatch" style={{ background: c, ...(own ? {} : { outline: `2px dashed ${STAR_COLOURS[c] ? '#c99a2c' : '#b3123d'}`, outlineOffset: 1, opacity: blocked ? 0.55 : 1 }) }} title={own ? undefined : `${priceText(`colour:${c}`)}${STAR_COLOURS[c] ? ' із Задзеркалля' : ''}`} onClick={() => onChange({ ...look, [key]: c })} />; })}
      </Group>
    );
  };
  const choices = (title: string, key: Choice, list: Options) => (
    <div><h3 className="mb-1.5 text-sm font-extrabold">{title}</h3><div className="grid grid-cols-3 gap-2">{freeFirst(key, list.filter(([id]) => !NEW_YEAR.has(`${key}:${id}`) || THEME.christmas || owned.includes(`${key}:${id}`) || look[key] === id), owned).map(([id, label]) => <Pick key={id} look={look} field={key} id={id} label={label} owned={owned} onChange={onChange} locked={lockPaid} wallet={wallet} />)}</div></div>
  );
  const tabs = extra ? [...TABS, extra.label] : [...TABS];
  const by: Record<string, [string, ReactNode][]> = {
    'Людина': [['Шкіра', colours('Шкіра', 'skin', SKIN)]],
    'Тіло': [['Тіло', <BodyFields look={look} onChange={onChange} />]],
    'Волосся': [['Зачіска', choices('Зачіска', 'hair', HAIR)], ['Колір', colours('Колір', 'hairColor', HAIR_COLORS)], ['Борода', choices('Борода й вуса', 'beard', BEARDS)]],
    'Одяг': [['Вбрання', choices('Вбрання', 'outfit', OUTFITS[look.gender])], ['Верх', colours('Верх', 'topColor', CLOTHES)], ...(LAYERED.has(look.outfit) ? [['Шар', colours('Верхній шар', 'layerColor', CLOTHES)] as [string, ReactNode]] : []), ['Низ', colours('Низ', 'bottomColor', CLOTHES)], ['Взуття', colours('Взуття', 'shoeColor', CLOTHES)], ['Куртка', choices('Верхній одяг', 'outer', OUTERS)], ...(look.outer ? [['Колір куртки', colours('Колір верхнього одягу', 'outerColor', CLOTHES)] as [string, ReactNode]] : []), ['Шарф', choices('Шарф', 'scarf', SCARVES)]],
    'Дрібниці': [['Головний убір', choices('Головний убір', 'hat', HATS)], ...(look.hat ? [['Колір убору', colours('Колір головного убору', 'hatColor', CLOTHES)] as [string, ReactNode]] : []), ['Окуляри', choices('Окуляри', 'glasses', GLASSES)], ['Прикраси', choices('Прикраси', 'extra', EXTRAS)]],
  };
  const sections = by[tab] ?? (extra ? [[extra.label, extra.node] as [string, ReactNode]] : []);
  return (
    <div className="grid min-w-0 gap-3">
      {!hideLook && <LookBar look={look} owned={owned} onChange={onChange} />}
      {/* The tabs wrap into rows, they never slide, and they stay on top while a long tab is scrolled. */}
      <div className="sticky top-0 z-10 -mx-1 grid grid-cols-[repeat(auto-fit,minmax(5.25rem,1fr))] gap-1.5 bg-cream px-1 py-1.5" role="tablist" aria-label="Що змінити">{tabs.map((t) => <button key={t} role="tab" aria-selected={t === tab} aria-pressed={t === tab} className="chip whitespace-nowrap !px-2" onClick={() => setTab(t)}>{t}</button>)}</div>
      <div className="space-y-4">{sections.map(([t, node]) => <div key={t}>{node}</div>)}</div>
    </div>
  );
}
