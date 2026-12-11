import { BEARDS, CLOTHES, DEFAULT_APPEARANCE, HAIR, HAIR_COLORS, OUTFITS, randomAppearance, type Appearance, type Gender } from '../models/look';
import { PETS } from '../models/pets';

/** Everything that is not listed here belongs to everybody. `aura` is the rating needed to buy it. */
/** `stars`: bought with stars from Задзеркалля instead of money (then `price` is 0). */
export const WEAR: Record<string, { price: number; aura?: number; stars?: number }> = {
  'outfit:van-cruiser-f': { price: 180 }, 'outfit:shop-clerk-f': { price: 180 }, 'outfit:commuter-f': { price: 260 }, 'outfit:session-player-f': { price: 320 }, 'outfit:power-suit-f': { price: 450 },
  'outfit:saloon-hostess': { price: 600 }, 'outfit:metalhead-f': { price: 350 }, 'outfit:apres-guest-f': { price: 300 }, 'outfit:roller-skater-f': { price: 220 }, 'outfit:barista': { price: 160 },
  'outfit:van-cruiser': { price: 180 }, 'outfit:student-m': { price: 200 }, 'outfit:jazz-elder': { price: 320 }, 'outfit:professor': { price: 380 }, 'outfit:commuter': { price: 450 },
  'outfit:it-tech': { price: 240 }, 'outfit:metalhead': { price: 350 }, 'outfit:apres-guest': { price: 300 }, 'outfit:gym-member': { price: 180 }, 'outfit:luthier': { price: 160 },
  'hat:jazz-elder': { price: 120 }, 'hat:apres-guest-f': { price: 90 }, 'hat:bartender': { price: 110 }, 'hat:session-player-f': { price: 200 },
  'glasses:professor': { price: 80 }, 'glasses:van-cruiser': { price: 150 },
  'outer:jacket': { price: 150 }, 'outer:coat': { price: 260 }, 'outer:puffer': { price: 220 }, 'outer:santa': { price: 350 },
  'petHat:cap': { price: 80 }, 'petHat:santa': { price: 100 }, 'petScarf:red': { price: 70 }, 'petScarf:blue': { price: 70 }, 'petScarf:stripe': { price: 90 }, 'petCoat:sweater': { price: 120 }, 'petCoat:hoodie': { price: 140 }, 'petCoat:xmas': { price: 150 },
  'extra:santa-hat': { price: 120 }, 'extra:antlers': { price: 180 }, 'extra:snowflake': { price: 200 },
  'outer:hoodie': { price: 140 }, 'outer:knit': { price: 160 }, 'outer:cardigan': { price: 180 }, 'outer:breton': { price: 150 }, 'outer:dots': { price: 170 }, 'outer:hearts': { price: 170 }, 'outer:stars': { price: 180 }, 'outer:argyle': { price: 190 }, 'outer:fair-isle': { price: 200 },
  'outer:xmas-trees': { price: 220 }, 'outer:xmas-snow': { price: 220 }, 'outer:xmas-deer': { price: 240 }, 'outer:xmas-candles': { price: 240 },
  'outer:plaid': { price: 150 }, 'outer:vest': { price: 120 }, 'outer:puffer-vest': { price: 180 }, 'outer:bomber': { price: 200 }, 'outer:raincoat': { price: 160 }, 'outer:parka': { price: 280 },
  'scarf:red': { price: 60 }, 'scarf:blue': { price: 60 }, 'scarf:knit': { price: 70 }, 'scarf:stripe': { price: 80 },
  'extra:beanie': { price: 90 }, 'extra:beret': { price: 110 }, 'extra:top-hat': { price: 220 }, 'extra:party-hat': { price: 80 }, 'extra:bow': { price: 70 }, 'extra:flower': { price: 90 }, 'extra:earmuffs': { price: 100 },
  'petHat:beanie': { price: 80 }, 'petHat:bow': { price: 60 }, 'petHat:party': { price: 70 }, 'petScarf:green': { price: 70 }, 'petScarf:knit': { price: 80 }, 'petScarf:bandana': { price: 70 },
  'petCoat:snow': { price: 150 }, 'petCoat:dots': { price: 130 }, 'petCoat:raincoat': { price: 130 }, 'petCoat:puffer': { price: 150 },
  'extra:vinok': { price: 250 }, 'extra:ears': { price: 300 }, 'extra:horns': { price: 400 }, 'extra:crown': { price: 1500, aura: 10 }, 'extra:halo': { price: 800, aura: 25 },
};
/** Free to everybody: two hairstyles, the first 4 hair and clothes colours, every skin tone. The rest is bought. */
const FREE_HAIR = ['commuter', 'suburban-mom', ''], FREE_COLOURS = 4;
const price = (item: string, p: number) => { WEAR[item] = { price: p }; };
HAIR.forEach(([id], i) => { if (!FREE_HAIR.includes(id)) price(`hair:${id}`, 90 + (i % 3) * 30); });
BEARDS.forEach(([id], i) => { if (id) price(`beard:${id}`, id.startsWith('g-') ? 100 + (i - 4) * 15 : 100 + i * 40); });
price('hat:trucker', 100); price('glasses:student-m', 100);
PETS.forEach(([id]) => { if (id) price(`pet:${id}`, id.startsWith('dog') ? 250 : 220); });
HAIR_COLORS.slice(FREE_COLOURS).forEach((c) => price(`colour:${c}`, 60));
CLOTHES.slice(FREE_COLOURS).forEach((c) => price(`colour:${c}`, 50));
/** Colours from Задзеркалля: golden, mint and twilight, for stars only. */
export const STAR_COLOURS: Record<string, number> = { '#ffcf3f': 4, '#5ff2c8': 6, '#7b5cff': 8 };
for (const [c, stars] of Object.entries(STAR_COLOURS)) WEAR[`colour:${c}`] = { price: 0, stars };
const starWord = (n: number) => { const t = n % 100, u = n % 10; return t > 10 && t < 20 ? 'зірок' : u === 1 ? 'зірка' : u >= 2 && u <= 4 ? 'зірки' : 'зірок'; };
/** The price as the player reads it: hryvnias, or stars. */
export const priceText = (item: string): string => { const w = WEAR[item]; return w?.stars ? `${w.stars} ${starWord(w.stars)}` : `${w?.price ?? 0} ₴`; };
export const starsText = (n: number): string => `${n} ${starWord(n)}`;
const SLOTS = ['outfit', 'outer', 'scarf', 'hat', 'glasses', 'extra', 'hair', 'beard', 'pet', 'petHat', 'petScarf', 'petCoat'] as const;
const COLOURS = ['skin', 'hairColor', 'topColor', 'layerColor', 'bottomColor', 'shoeColor', 'outerColor', 'hatColor'] as const;
export const has = (owned: readonly string[], item: string) => !Object.hasOwn(WEAR, item) || owned.includes(item);

/** Takes off what the player has not bought. */
export function dress(a: Appearance, owned: readonly string[]): Appearance {
  const out = { ...a };
  for (const s of SLOTS) if (!has(owned, `${s}:${a[s]}`)) out[s] = s === 'outfit' ? OUTFITS[a.gender][0][0] : s === 'hair' ? (a.gender === 'male' ? 'commuter' : DEFAULT_APPEARANCE.hair) : '';
  for (const c of COLOURS) if (a[c] && !has(owned, `colour:${a[c]}`)) out[c] = c === 'hairColor' ? DEFAULT_APPEARANCE.hairColor : c === 'skin' ? DEFAULT_APPEARANCE.skin : '';
  return out;
}
/** The first thing on this person that still has to be bought. */
export const unpaid = (a: Appearance, owned: readonly string[]) => [...SLOTS.map((s) => `${s}:${a[s]}`), ...COLOURS.map((c) => `colour:${a[c]}`)].find((i) => !has(owned, i)) ?? null;
/** A random look made of things the player may wear. */
export function randomOwned(owned: readonly string[], name: string, gender?: Gender): Appearance {
  const a = randomAppearance(Math.random, name, gender), mine = OUTFITS[a.gender].filter(([id]) => has(owned, `outfit:${id}`));
  return dress({ ...a, outfit: mine[Math.floor(Math.random() * mine.length)][0] }, owned);
}
/** Free and owned things first, the ones that cost money last (cheapest of those first). The order inside each group stays as designed. */
export function freeFirst<T extends readonly [string, string]>(field: string, list: readonly T[], owned: readonly string[]): T[] {
  const rank = ([id]: T) => (has(owned, `${field}:${id}`) ? 0 : 1 + (WEAR[`${field}:${id}`]?.price ?? 0) / 1e5);
  return [...list].sort((a, b) => rank(a) - rank(b));
}
