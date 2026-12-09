import { MEDICINE, SECRETS, SHOP } from './content';
import type { Needs } from './logic';
import { DESIGNS, levelOf, type Gear } from './upgrades';

/** What a player carries: the three pocket stocks, pet food, and the bag of drinks, snacks and medicine. */
export interface Carrying { cigarettes: number; snack: number; coffee: number; pet_food: number; bag: Record<string, number>; gear?: Gear }
/** `smoke`: heater sticks or vape liquid, lit like cigarettes; `gear`: devices and lighters, kept and never used up (a device is smoked, a lighter picked). */
export type CarriedKind = 'cigarettes' | 'smoke' | 'gear' | 'stock' | 'bag' | 'pet';
export interface Carried { id: string; shot: string; name: string; note: string; count: number; kind: CarriedKind; verb: string; gives?: Partial<Needs> }

/** What the pocket stocks do when used. Money and stock are decided on the server; the needs are the game's own. */
export const STOCK_EFFECT: Record<'snack' | 'coffee', Partial<Needs>> = { snack: { energy: 22, fun: 15 }, coffee: { energy: 45, thirst: 10 } };

/** Devices and lighters: bought once, kept for good. */
const GEAR = SHOP.filter((s) => s.gear);

/** Everything that can sit in the bag, in shelf order: the vending machine first, then the pharmacy. */
const DRINKS = new Set(['red-bull', 'zhyvchyk', 'kvas', 'soda']);
export const KEPT: { id: string; name: string; note: string; verb: string; gives: Partial<Needs> }[] = [
  ...SHOP.filter((s) => !s.stock && s.gives).map((s) => ({ id: s.id, name: s.name, note: s.note, verb: DRINKS.has(s.id) ? 'Випити' : 'З’їсти', gives: s.gives! })),
  ...MEDICINE.map((m) => ({ id: m.id, name: m.name, note: m.note, verb: 'Прийняти', gives: m.gives })),
  ...SECRETS.map((s) => ({ id: s.id, name: s.name, note: s.note, verb: 'Випити', gives: s.gives })),
];

/** The things in the player's hands, only those they have, in a steady order. */
export function carried(p: Carrying): Carried[] {
  const list: Carried[] = [
    { id: 'cigarettes', shot: levelOf(p.gear, 'cigcase') ? `cigcase@${levelOf(p.gear, 'cigcase')}` : 'cigs-step', name: 'Цигарки', note: 'Шкодять легеням. Курити можна надворі.', count: p.cigarettes, kind: 'cigarettes', verb: 'Закурити' },
    { id: 'heat-sticks', shot: 'heat-sticks', name: 'Стіки «Жар»', note: 'Для нагрівача. Шкодять легеням. Курити можна надворі.', count: p.bag['heat-sticks'] ?? 0, kind: 'smoke', verb: 'Закурити' },
    { id: 'vape-liquid', shot: 'vape-liquid', name: 'Рідина «Хмара»', note: 'Для вейпа. Шкодить легеням. Курити можна надворі.', count: p.bag['vape-liquid'] ?? 0, kind: 'smoke', verb: 'Подимити' },
    ...GEAR.map((g): Carried => {
      const level = levelOf(p.gear, g.id);
      return { id: g.id, shot: level ? `${g.id}@${level}` : g.id, name: g.name, note: level ? `Дизайн «${DESIGNS[level]}», рівень ${level}` : g.note, count: p.bag[g.id] ?? 0, kind: 'gear', verb: g.id === 'heater' ? 'Закурити' : g.id === 'vape' ? 'Подимити' : 'Взяти' };
    }),
    { id: 'snack', shot: 'snack', name: 'Грінки', note: 'Трохи сил і настрою.', count: p.snack, kind: 'stock', verb: 'З’їсти', gives: STOCK_EFFECT.snack },
    { id: 'coffee', shot: 'coffee', name: 'Кава', note: 'Бадьорить.', count: p.coffee, kind: 'stock', verb: 'Випити', gives: STOCK_EFFECT.coffee },
    { id: 'pet_food', shot: 'pet-food-small', name: 'Корм', note: 'Для тварин: натисніть на кота чи свого друга.', count: p.pet_food, kind: 'pet', verb: '' },
    ...KEPT.map((k): Carried => ({ id: k.id, shot: k.id, name: k.name, note: k.note, count: p.bag[k.id] ?? 0, kind: 'bag', verb: k.verb, gives: k.gives })),
  ];
  return list.filter((c) => c.count > 0);
}

/** The number on the bag button. */
export const carriedCount = (p: Carrying): number => carried(p).reduce((n, c) => n + c.count, 0);
