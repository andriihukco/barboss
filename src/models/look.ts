import { sanitizeGear, type Gear } from '../game/upgrades';
import { PET_COATS, PET_HATS, PET_SCARVES, isPet } from './pets';

export type Gender = 'female' | 'male';
/** An empty colour means "as designed". */
export interface Appearance {
  name: string; gender: Gender; outfit: string; hair: string; hat: string; glasses: string; beard: string; extra: string;
  /** Outerwear over the outfit: a jacket, a coat, a down jacket. Empty for none. */
  outer: string;
  /** A scarf round the neck, over everything. Empty for none. */
  scarf: string;
  /** Body size, whole numbers from -100 to 100 (0 or missing is the pack's own body): height, build (-100 XS, 0 M, 100 XL) and muscles. See shape.ts. */
  height?: number; build?: number; muscle?: number;
  skin: string; hairColor: string; topColor: string; layerColor: string; bottomColor: string; shoeColor: string;
  /** Colour of the outerwear. Empty means as designed. */
  outerColor: string;
  /** Colour of the hat, when the hat has one to change. Empty or missing means the layer colour, as before. */
  hatColor?: string;
  /** A dog or a cat that comes along; empty for none. */
  pet: string;
  /** Its hat, scarf and jumper; empty for none. */
  petHat: string; petScarf: string; petCoat: string;
  /** What the owner calls the pet: letters only, checked again on the server. */
  petName?: string;
  /** Rating shown next to the name; the server fills it in. */
  aura?: number;
  /** Set by the server for admins; shows a diamond by the name. */
  admin?: boolean;
  /** Set by the server for VIP players; shows a gold gem by the name. */
  vip?: boolean;
  /** Levels of upgraded smoking things; the server fills it in, so others see the same designs. */
  gear?: Gear;
  /** Bar staff: the BB print on the chest. Only the game's own people wear it; a player's look never carries it (fromRaw drops it). */
  uniform?: boolean;
}
import { clampShape } from './shape';
type Options = readonly (readonly [id: string, label: string])[];

export const OUTFITS: Record<Gender, Options> = {
  female: [['suburban-mom', 'Футболка'], ['student-f', 'Кардиган'], ['van-cruiser-f', 'Джинсівка'], ['shop-clerk-f', 'Куртка'], ['commuter-f', 'Жакет'], ['session-player-f', 'Піджак'], ['power-suit-f', 'Костюм'], ['saloon-hostess', 'Довга сукня'], ['villager-f', 'Сукня з фартухом'], ['metalhead-f', 'Рокерський жилет'], ['apres-guest-f', 'Зимова куртка'], ['roller-skater-f', 'Спідниця'], ['barista', 'Фартух']],
  male: [['shop-clerk', 'Футболка'], ['trucker', 'Сорочка'], ['van-cruiser', 'Джинсівка'], ['student-m', 'Жилет і сорочка'], ['jazz-elder', 'Жилет із закотом'], ['professor', 'Твідовий піджак'], ['commuter', 'Костюм'], ['it-tech', 'Сорочка з краваткою'], ['metalhead', 'Рокерський жилет'], ['apres-guest', 'Зимова куртка'], ['suburban-dad', 'Шорти'], ['gym-member', 'Спортивний'], ['luthier', 'Фартух']],
};
export const HAIR: Options = [['commuter', 'Коротка'], ['commuter-f', 'Каре'], ['suburban-mom', 'Хвіст'], ['villager-f', 'Гулька'], ['power-suit-f', 'Хвилясте'], ['metalhead-f', 'Довге'], ['roller-skater-f', 'З обручем'], ['', 'Без волосся'],
  // Made in code (hairdo.ts), in the player's hair colour. After the pack's own, so seeds that pick by position stay the same.
  ['g-buzz', 'Під нуль'], ['g-spikes', 'Їжачок'], ['g-quiff', 'Чуб'], ['g-mohawk', 'Ірокез'], ['g-afro', 'Афро'], ['g-buns', 'Два пучки'], ['g-sweep', 'Зачіс набік'], ['g-pigtails', 'Дві кіски']];
export const HATS: Options = [['', 'Немає'], ['trucker', 'Кепка'], ['jazz-elder', 'Картуз'], ['apres-guest-f', 'Шапка'], ['bartender', 'Козирок'], ['session-player-f', 'Навушники']];
export const GLASSES: Options = [['', 'Немає'], ['professor', 'Тонкі'], ['student-m', 'Квадратні'], ['van-cruiser', 'Темні']];
export const BEARDS: Options = [['', 'Немає'], ['shop-clerk', 'Щетина'], ['van-cruiser', 'Вуса'], ['metalhead', 'Борода'],
  ['g-goatee', 'Козяча борідка'], ['g-cossack', 'Козацькі вуса'], ['g-sideburns', 'Бакенбарди'], ['g-patch', 'Мушка'], ['g-long', 'Довга борода'], ['g-full', 'Густа борода']];
export const EXTRAS: Options = [['', 'Немає'], ['vinok', 'Віночок'], ['ears', 'Котячі вушка'], ['horns', 'Ріжки'], ['crown', 'Корона'], ['halo', 'Німб'], ['santa-hat', 'Ковпак Діда Мороза'], ['antlers', 'Оленячі роги'], ['snowflake', 'Сніжинка'],
  ['beanie', 'Шапка з помпоном'], ['beret', 'Берет'], ['top-hat', 'Циліндр'], ['party-hat', 'Святковий ковпачок'], ['bow', 'Бантик'], ['flower', 'Квітка'], ['earmuffs', 'Хутряні навушники']];
/** Worn over the outfit, on top of a T-shirt or a shirt. The first four keep their places: random guests pick from them. */
export const OUTERS: Options = [['', 'Немає'], ['jacket', 'Куртка'], ['coat', 'Плащ'], ['puffer', 'Пуховик'], ['santa', 'Новорічний кожух'],
  ['hoodie', 'Худі'], ['knit', 'Светр у рубчик'], ['cardigan', 'Довгий кардиган'], ['breton', 'Тільник'], ['dots', 'Светр у горошок'], ['hearts', 'Светр із сердечками'], ['stars', 'Светр із зірками'], ['argyle', 'Светр із ромбами'], ['fair-isle', 'Светр із візерунком'],
  ['xmas-trees', 'Светр з ялинками'], ['xmas-snow', 'Светр зі сніжинками'], ['xmas-deer', 'Светр з оленями'], ['xmas-candles', 'Светр зі свічками'],
  ['plaid', 'Сорочка в клітинку'], ['vest', 'Жилетка'], ['puffer-vest', 'Пухова жилетка'], ['bomber', 'Бомбер'], ['raincoat', 'Дощовик'], ['parka', 'Парка']];
/** Round the neck, over the outfit and the coat. */
export const SCARVES: Options = [['', 'Немає'], ['red', 'Червоний'], ['blue', 'Синій'], ['knit', 'В\'язаний'], ['stripe', 'Смугастий']];
/** Winter-event things: for sale only while the Christmas theme is on. Whoever owns them keeps them. */
export const NEW_YEAR = new Set(['extra:santa-hat', 'extra:antlers', 'extra:snowflake', 'outer:santa', 'outer:xmas-trees', 'outer:xmas-snow', 'outer:xmas-deer', 'outer:xmas-candles', 'scarf:stripe', 'petHat:santa', 'petScarf:stripe', 'petCoat:xmas', 'petCoat:snow']);
export const SKIN = ['#f0c8a6', '#eab38c', '#d9a07a', '#c58c64', '#96623e', '#6e4630'];
/** A skin tone along the whole range of SKIN, from 0 (lightest) to 100 (darkest), as a colour. */
export function skinAt(t: number): string {
  const x = Math.max(0, Math.min(1, t / 100)) * (SKIN.length - 1), i = Math.min(SKIN.length - 2, Math.floor(x)), f = x - i;
  const a = SKIN[i], b = SKIN[i + 1], ch = (c: string, k: number) => parseInt(c.slice(1 + 2 * k, 3 + 2 * k), 16);
  return '#' + [0, 1, 2].map((k) => Math.round(ch(a, k) + (ch(b, k) - ch(a, k)) * f).toString(16).padStart(2, '0')).join('');
}
/** Where a skin colour sits on that range: the nearest tone. */
export function toneOf(hex: string): number {
  const ch = (c: string, k: number) => parseInt(c.slice(1 + 2 * k, 3 + 2 * k), 16);
  let best = 0, gap = Infinity;
  for (let t = 0; t <= 100; t++) { const c = skinAt(t), d = [0, 1, 2].reduce((n, k) => n + (ch(c, k) - ch(hex, k)) ** 2, 0); if (d < gap) { gap = d; best = t; } }
  return best;
}
export const HAIR_COLORS = ['#1e1612', '#3a2a20', '#5a3a22', '#8a5a30', '#b07a3c', '#d8b46a', '#8a2a1e', '#b8b2a8', '#c94f7c', '#2f5fa8'];
/** The last three are bought with stars from Задзеркалля (game/wear STAR_COLOURS). */
export const CLOTHES = ['#f4f0e6', '#24262b', '#b3123d', '#2f5f86', '#3f7d5a', '#e0a93b', '#6a4a8a', '#d8705a', '#7a8088', '#b8a27a', '#f28ab8', '#5a3a2a', '#ffcf3f', '#5ff2c8', '#7b5cff'];

export const DEFAULT_APPEARANCE: Appearance = { name: 'Оксана', gender: 'female', outfit: 'suburban-mom', hair: 'suburban-mom', hat: '', glasses: '', beard: '', extra: '', outer: '', scarf: '', skin: SKIN[1], hairColor: HAIR_COLORS[3], topColor: '', layerColor: '', bottomColor: '', shoeColor: '', outerColor: '', pet: '', petHat: '', petScarf: '', petCoat: '' };
export const LAYERED = new Set(['student-f', 'van-cruiser-f', 'shop-clerk-f', 'commuter-f', 'session-player-f', 'power-suit-f', 'saloon-hostess', 'villager-f', 'metalhead-f', 'apres-guest-f', 'barista', 'van-cruiser', 'student-m', 'jazz-elder', 'professor', 'commuter', 'metalhead', 'apres-guest', 'luthier']);

/** Small deterministic random source, so computer guests look the same for a given seed. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function randomAppearance(rnd: () => number = Math.random, name = '', only?: Gender): Appearance {
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
  const gender = only ?? pick(['female', 'male'] as const), f = gender === 'female';
  const look: Appearance = {
    name, gender, outfit: pick(OUTFITS[gender])[0], hair: f ? pick(HAIR.slice(1, 7))[0] : pick([HAIR[0], HAIR[0], HAIR[0], HAIR[5], HAIR[7]])[0],
    hat: rnd() < 0.2 ? pick(HATS.slice(1))[0] : '', glasses: rnd() < 0.25 ? pick(GLASSES.slice(1))[0] : '', beard: f || rnd() < 0.5 ? '' : pick(BEARDS.slice(1, 4))[0], extra: '', outer: '', scarf: '',
    skin: pick(SKIN.slice(0, 5)), hairColor: pick(HAIR_COLORS.slice(0, 8)),
    topColor: rnd() < 0.3 ? pick(CLOTHES) : '', layerColor: '', bottomColor: '', shoeColor: '', outerColor: '', pet: '', petHat: '', petScarf: '', petCoat: '',
  };
  // Drawn last, so the looks that older seeds gave stay the same. Only everyday coats: the winter-event one is not handed out.
  return rnd() < 0.18 ? { ...look, outer: pick(OUTERS.slice(1, 4))[0] } : look;
}

/** A pet's name: 1 to 16 letters, spaces, hyphens or apostrophes. Anything else is dropped. */
export const PET_NAME = /^[A-Za-zЀ-ӿ][A-Za-zЀ-ӿ '’-]{0,15}$/;
/** True when the pet has no name yet, or a name that passes the rule. */
export const petNameOk = (l: Pick<Appearance, 'petName'>): boolean => !l.petName?.trim() || PET_NAME.test(l.petName.trim());
const petNameOf = (r: Record<string, unknown>): { petName?: string } => { const n = typeof r.petName === 'string' ? r.petName.trim() : ''; return r.pet && PET_NAME.test(n) ? { petName: n } : {}; };

/** Only the sizes that differ from the pack's body are kept, so a plain look stays as short as it was. */
const shapeOf = (r: Record<string, unknown>): Pick<Appearance, 'height' | 'build' | 'muscle'> => {
  const out: Pick<Appearance, 'height' | 'build' | 'muscle'> = {};
  for (const k of ['height', 'build', 'muscle'] as const) { const v = clampShape(r[k]); if (v) out[k] = v; }
  return out;
};

/** Looks also arrive from other players, so every field is checked. */
export function sanitizeAppearance(raw: unknown): Appearance {
  const r = (typeof raw === 'object' && raw ? raw : {}) as Record<string, unknown>, d = DEFAULT_APPEARANCE;
  const gender: Gender = r.gender === 'male' ? 'male' : 'female';
  const one = (k: string, o: Options, or: string) => (o.some(([id]) => id === r[k]) ? (r[k] as string) : or);
  const hex = (k: string, or = '') => (typeof r[k] === 'string' && /^#[0-9a-f]{6}$/i.test(r[k] as string) ? (r[k] as string) : or);
  return {
    name: String(r.name ?? '').slice(0, 25).trim() || d.name, gender, outfit: one('outfit', OUTFITS[gender], OUTFITS[gender][0][0]), hair: one('hair', HAIR, gender === 'male' ? HAIR[0][0] : d.hair),
    hat: one('hat', HATS, ''), glasses: one('glasses', GLASSES, ''), beard: one('beard', BEARDS, ''), extra: one('extra', EXTRAS, ''), outer: one('outer', OUTERS, ''), scarf: one('scarf', SCARVES, ''), skin: hex('skin', d.skin), hairColor: hex('hairColor', d.hairColor),
    topColor: hex('topColor'), layerColor: hex('layerColor'), bottomColor: hex('bottomColor'), shoeColor: hex('shoeColor'), outerColor: hex('outerColor'), pet: isPet(r.pet) ? r.pet : '', ...petNameOf(r), petHat: one('petHat', PET_HATS, ''), petScarf: one('petScarf', PET_SCARVES, ''), petCoat: one('petCoat', PET_COATS, ''),
    ...(hex('hatColor') ? { hatColor: hex('hatColor') } : {}),
    ...shapeOf(r),
    ...(r.admin === true ? { admin: true } : {}),
    ...(r.vip === true ? { vip: true } : {}),
    ...(sanitizeGear(r.gear) ? { gear: sanitizeGear(r.gear) } : {}),
    ...(Number.isInteger(r.aura) && (r.aura as number) > 0 ? { aura: r.aura as number } : {}),
  };
}
