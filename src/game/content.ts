import type { Needs } from './logic';

export const BAR_NAME = 'BarBoss';

/** Three rules, accepted once by every player, each with an icon (a 24-grid stroke path). */
export const RULES: [title: string, text: string, icon: string][] = [
  ['Поважай усіх', 'Без ворожнечі, погроз і домагань. Почув «ні», зупинись.', 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'],
  ['Без спаму й шахрайства', 'Не видурюємо гроші й не розсилаємо посилань.', 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM12 8v5M12 16h.01'],
  ['Приватність', 'Не публікуємо чужих імен, адрес і фото.', 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3'],
];

/** How many glasses the bar owns. The server counts which of them are dirty. */
export const GLASSES = 24;
/** What a drink is: it decides what a glass does to the drinker, where the barman makes it and how a working player serves it. */
export type Kind = 'cocktail' | 'coffee' | 'tea' | 'soft' | 'beer' | 'wine' | 'spirit';
/** The shape of the glass or cup (src/scene/glass.ts draws each). */
export type Vessel = 'rocks' | 'coupe' | 'highball' | 'copper' | 'demitasse' | 'cup' | 'cappuccino' | 'latte' | 'tea' | 'juice' | 'jar' | 'pint' | 'mug' | 'tulip' | 'redwine' | 'whitewine' | 'flute' | 'shot' | 'tumbler' | 'balloon' | 'copita' | 'caballito' | 'snifter';
/** Anything the barman serves in a glass or a cup. `top` is a second layer: foam, milk, a beer's head or the coffee over orange juice. */
export interface Beverage { id: string; name: string; price: number; kind: Kind; color: string; glass: Vessel; top?: string; garnish?: string }
export interface Cocktail extends Beverage { kind: 'cocktail'; base: string; mixer: string; garnish: string }
export const BASES = ['Горілка', 'Вишнівка', 'Медовуха', 'Хріновуха'];
export const MIXERS = ['Узвар', 'Імбирний ель', 'Ігристе', 'Березовий сік'];
export const GARNISHES = ['Вишня', 'Лайм', 'М’ята', 'Стручок перцю'];
export const COCKTAILS: Cocktail[] = [
  { kind: 'cocktail', id: 'try-vyshni', name: 'Три вишні', price: 95, base: 'Вишнівка', mixer: 'Ігристе', garnish: 'Вишня', color: '#b3123d', glass: 'coupe' },
  { kind: 'cocktail', id: 'kyivskyi-mul', name: 'Київський мул', price: 85, base: 'Горілка', mixer: 'Імбирний ель', garnish: 'Лайм', color: '#e0c27a', glass: 'copper' },
  { kind: 'cocktail', id: 'karpatskyi-vechir', name: 'Карпатський вечір', price: 80, base: 'Медовуха', mixer: 'Узвар', garnish: 'М’ята', color: '#b8651b', glass: 'rocks' },
  { kind: 'cocktail', id: 'kozatska-vdacha', name: 'Козацька вдача', price: 75, base: 'Хріновуха', mixer: 'Березовий сік', garnish: 'Стручок перцю', color: '#d9d3a0', glass: 'rocks' },
  { kind: 'cocktail', id: 'odeskyi-briz', name: 'Одеський бриз', price: 90, base: 'Горілка', mixer: 'Ігристе', garnish: 'М’ята', color: '#9fd8c8', glass: 'coupe' },
  { kind: 'cocktail', id: 'lvivskyi-doshch', name: 'Львівський дощ', price: 85, base: 'Вишнівка', mixer: 'Узвар', garnish: 'Лайм', color: '#7d1f3c', glass: 'highball' },
];

/** The rest of the bar, grouped by kind in menu order. Prices match server/migrations/049_full_bar.sql. */
export const DRINKS: Beverage[] = [
  { id: 'espresso', name: 'Еспресо', price: 35, kind: 'coffee', color: '#3a1c0d', glass: 'demitasse', top: '#b87a3d' },
  { id: 'americano', name: 'Американо', price: 40, kind: 'coffee', color: '#4a2412', glass: 'cup' },
  { id: 'cappuccino', name: 'Капучино', price: 55, kind: 'coffee', color: '#9c6a43', glass: 'cappuccino', top: '#f3e6d2' },
  { id: 'latte', name: 'Лате', price: 60, kind: 'coffee', color: '#c69a6d', glass: 'latte', top: '#f6ecdc' },
  { id: 'orange-coffee', name: 'Апельсинова кава', price: 65, kind: 'coffee', color: '#f29a1f', glass: 'highball', top: '#43200f', garnish: 'Апельсин' },
  { id: 'tea', name: 'Чай', price: 30, kind: 'tea', color: '#b4561a', glass: 'tea', garnish: 'Лимон' },
  { id: 'juice-orange', name: 'Апельсиновий сік', price: 45, kind: 'soft', color: '#ffa414', glass: 'juice', garnish: 'Апельсин' },
  { id: 'juice-apple', name: 'Яблучний сік', price: 40, kind: 'soft', color: '#d8a52c', glass: 'juice' },
  { id: 'juice-tomato', name: 'Томатний сік', price: 40, kind: 'soft', color: '#c22c1a', glass: 'juice' },
  { id: 'lemonade', name: 'Лимонад', price: 45, kind: 'soft', color: '#e8e06a', glass: 'jar', garnish: 'Лимон' },
  { id: 'beer-light', name: 'Світле пиво', price: 60, kind: 'beer', color: '#e9a91c', glass: 'pint', top: '#fdf6e3' },
  { id: 'beer-dark', name: 'Темне пиво', price: 65, kind: 'beer', color: '#3b1a0a', glass: 'mug', top: '#e8d3a8' },
  { id: 'cider', name: 'Сидр', price: 65, kind: 'beer', color: '#e3b84a', glass: 'tulip' },
  { id: 'wine-red', name: 'Червоне вино', price: 80, kind: 'wine', color: '#6e0f27', glass: 'redwine' },
  { id: 'wine-white', name: 'Біле вино', price: 80, kind: 'wine', color: '#e6d583', glass: 'whitewine' },
  { id: 'wine-sparkling', name: 'Ігристе вино', price: 90, kind: 'wine', color: '#f0dc92', glass: 'flute' },
  { id: 'vodka', name: 'Горілка', price: 50, kind: 'spirit', color: '#dcebf2', glass: 'shot' },
  { id: 'whisky', name: 'Віскі', price: 90, kind: 'spirit', color: '#b96a14', glass: 'rocks' },
  { id: 'gin', name: 'Джин', price: 85, kind: 'spirit', color: '#cfe6e0', glass: 'balloon', garnish: 'Лайм' },
  { id: 'rum', name: 'Ром', price: 80, kind: 'spirit', color: '#8a3d10', glass: 'copita' },
  { id: 'tequila', name: 'Текіла', price: 80, kind: 'spirit', color: '#e9d79a', glass: 'caballito', garnish: 'Лайм' },
  { id: 'cognac', name: 'Коньяк', price: 100, kind: 'spirit', color: '#9a3f0c', glass: 'snifter' },
];
/** Everything that can be ordered at the counter (the secret cocktails are brewed, not ordered). */
export const MENU: Beverage[] = [...COCKTAILS, ...DRINKS];
export const isCocktail = (d: Beverage): d is Cocktail => d.kind === 'cocktail';
/** What a whole glass does: the needs it gives and what it costs the liver. It is drunk in sips, a share at a time. */
export const EFFECTS: Record<Kind, { gives: Partial<Needs>; liver: number }> = {
  cocktail: { gives: { thirst: 45, fun: 12 }, liver: -14 },
  coffee: { gives: { energy: 35, thirst: 10 }, liver: 0 },
  tea: { gives: { thirst: 45, fun: 5 }, liver: 0 },
  soft: { gives: { thirst: 45, fun: 5 }, liver: 0 },
  beer: { gives: { thirst: 30, fun: 15 }, liver: -8 },
  wine: { gives: { thirst: 20, fun: 18 }, liver: -12 },
  spirit: { gives: { thirst: 5, fun: 25 }, liver: -18 },
};

/** Secret cocktails: one ingredient found in Задзеркалля and a few stars (never money). Made at the bar, drunk from the bag.
 *  `need` is the find (game/maze FIND); the server holds the same list (server/migrations/048_maze.sql brew_secret). */
export interface Secret extends Cocktail { need: 'star-cherry' | 'silver-mint' | 'night-lime' | 'fire-pepper' | 'gold-honey'; stars: number; note: string; gives: Partial<Needs> }
export const SECRETS: Secret[] = [
  { kind: 'cocktail', id: 'secret-zoriana-nich', name: 'Зоряна ніч', need: 'star-cherry', stars: 2, price: 0, base: 'Вишнівка', mixer: 'Ігристе', garnish: 'Вишня', color: '#5b2a86', glass: 'coupe', note: 'Настрій +40, спілкування +20', gives: { fun: 40, social: 20 } },
  { kind: 'cocktail', id: 'secret-sribnyi-tuman', name: 'Срібний туман', need: 'silver-mint', stars: 3, price: 0, base: 'Горілка', mixer: 'Березовий сік', garnish: 'М’ята', color: '#cfe8ee', glass: 'highball', note: 'Спрага +50, настрій +30', gives: { thirst: 50, fun: 30 } },
  { kind: 'cocktail', id: 'secret-pivnichne-siaivo', name: 'Північне сяйво', need: 'night-lime', stars: 4, price: 0, base: 'Медовуха', mixer: 'Імбирний ель', garnish: 'Лайм', color: '#3fd6a0', glass: 'highball', note: 'Енергія +50, настрій +35', gives: { energy: 50, fun: 35 } },
  { kind: 'cocktail', id: 'secret-vohnianyi-tanok', name: 'Вогняний танок', need: 'fire-pepper', stars: 5, price: 0, base: 'Хріновуха', mixer: 'Узвар', garnish: 'Стручок перцю', color: '#e2451f', glass: 'rocks', note: 'Енергія +70, спілкування +30', gives: { energy: 70, social: 30 } },
  { kind: 'cocktail', id: 'secret-medovyi-misiats', name: 'Медовий місяць', need: 'gold-honey', stars: 8, price: 0, base: 'Медовуха', mixer: 'Ігристе', garnish: 'М’ята', color: '#f2b632', glass: 'coupe', note: 'Усе по +40', gives: { thirst: 40, energy: 40, fun: 40, social: 40 } },
];

/** Goods with a `stock` go into the pocket; the others go into the bag (see game/bag.ts). Both are used from the inventory. */
/** `gear`: a device or lighter, bought once and kept; `needs`: a refill sold only to whoever owns that device (the server checks both). */
export interface ShopItem { id: string; name: string; note: string; price: number; qty: number; stock?: 'cigarettes' | 'snack' | 'coffee'; gives?: Partial<Needs>; gear?: true; needs?: string }
export const SHOP: ShopItem[] = [
  { id: 'cigs-step', name: 'Цигарки «Степові»', note: 'Пачка, 20 шт.', price: 120, qty: 20, stock: 'cigarettes' },
  { id: 'cigs-nich', name: 'Цигарки «Тиха ніч»', note: 'Півпачки, 10 шт.', price: 65, qty: 10, stock: 'cigarettes' },
  { id: 'heater', name: 'Нагрівач «Жар»', note: 'Гріє тютюнові стіки. Купується один раз', price: 900, qty: 1, gear: true },
  { id: 'heat-sticks', name: 'Стіки «Жар»', note: 'Пачка, 20 шт. Потрібен нагрівач', price: 150, qty: 20, needs: 'heater' },
  { id: 'vape', name: 'Вейп «Хмара»', note: 'Купується один раз', price: 600, qty: 1, gear: true },
  { id: 'vape-liquid', name: 'Рідина «Хмара»', note: 'На 20 разів. Потрібен вейп', price: 120, qty: 20, needs: 'vape' },
  { id: 'lighter', name: 'Запальничка', note: 'Замість сірників', price: 40, qty: 1, gear: true },
  { id: 'lighter-clip', name: 'Кліпер-запальничка', note: 'Багаторазова', price: 120, qty: 1, gear: true },
  { id: 'lighter-petrol', name: 'Бензинова запальничка', note: 'Металева, з кришкою', price: 450, qty: 1, gear: true },
  { id: 'snack', name: 'Грінки з часником', note: '+ настрій та енергія', price: 45, qty: 1, stock: 'snack' },
  { id: 'coffee', name: 'Кава з собою', note: '+ багато енергії', price: 40, qty: 1, stock: 'coffee' },
  { id: 'red-bull', name: 'ЧерБик', note: 'Енергія +50, спрага +10', price: 65, qty: 1, gives: { energy: 50, thirst: 10 } },
  { id: 'zhyvchyk', name: 'Бульк яблучний', note: 'Спрага +35, настрій +8', price: 35, qty: 1, gives: { thirst: 35, fun: 8 } },
  { id: 'kvas', name: 'Квас', note: 'Спрага +40', price: 35, qty: 1, gives: { thirst: 40 } },
  { id: 'soda', name: 'Вода з газом', note: 'Спрага +30', price: 25, qty: 1, gives: { thirst: 30 } },
  { id: 'sausage-roll', name: 'Сосиска в тісті', note: 'Енергія +30, настрій +10', price: 50, qty: 1, gives: { energy: 30, fun: 10 } },
  { id: 'mivina', name: 'Локшина-хвилинка', note: 'Енергія +20, настрій +8', price: 30, qty: 1, gives: { energy: 20, fun: 8 } },
  { id: 'seeds', name: 'Насіння', note: 'Настрій +18', price: 30, qty: 1, gives: { fun: 18 } },
  { id: 'corn-puffs', name: 'Кукурудзяні палички', note: 'Настрій +12, енергія +10', price: 35, qty: 1, gives: { fun: 12, energy: 10 } },
  { id: 'curd-bar', name: 'Глазурований сирок', note: 'Енергія +12, настрій +8', price: 30, qty: 1, gives: { energy: 12, fun: 8 } },
  { id: 'chocolate', name: 'Шоколадка', note: 'Енергія +18, настрій +12', price: 40, qty: 1, gives: { energy: 18, fun: 12 } },
];

/** Free water from the bar tap. */
export interface WaterEffect { id: string; name: string; note: string; gives: Partial<Needs> }
export const WATER_EFFECT: WaterEffect = { id: 'water', name: 'Вода з крана', note: 'Безплатно. Спрага -30', gives: { thirst: -30 } };

export interface Medicine { id: string; name: string; note: string; price: number; gives: Partial<Needs> }
export const MEDICINE: Medicine[] = [
  { id: 'charcoal', name: 'Активоване вугілля', note: 'Сорбент. Здоров’я +20', price: 25, gives: { health: 20 } },
  { id: 'sorbent', name: 'Сорбент у порошку', note: 'Діє сильніше. Здоров’я +45', price: 55, gives: { health: 45 } },
  { id: 'salts', name: 'Сольовий розчин', note: 'Здоров’я +25, спрага +30', price: 50, gives: { health: 25, thirst: 30 } },
  { id: 'vitamin-c', name: 'Вітамін C', note: 'Здоров’я +10, енергія +20', price: 35, gives: { health: 10, energy: 20 } },
];
/** Sold at the zoo shop by the park. A portion feeds a pet once; the number of portions is kept in the profile and spent on the server. */
export interface PetFood { id: string; name: string; note: string; price: number; qty: number; stock: 'pet_food' }
export const PET_FOOD: PetFood[] = [
  { id: 'pet-food-small', name: 'Корм «Смаколик»', note: 'Пакетик, 3 порції', price: 30, qty: 3, stock: 'pet_food' },
  { id: 'pet-food-big', name: 'Корм «Мурчик» великий', note: 'Мішок, 12 порцій', price: 100, qty: 12, stock: 'pet_food' },
];
/** Amounts the cash machine offers, in hryvnias. */
export const TOP_UPS = [200, 500, 1000];

export type Reward = 'serve_perfect' | 'serve_ok' | 'tend_perfect' | 'tend_ok' | 'dishes' | 'ttt_win' | 'four_win' | 'pool_win' | 'hockey_win' | 'dice_win' | 'chess_win' | 'checkers_win' | 'reversi_win' | 'gomoku_win' | 'sea_win' | 'kalah_win' | 'hex_win' | 'duel_win' | 'durak_win' | 'words_win' | 'codes_win' | 'quiz_win' | 'cities_win' | 'spy_win' | 'hang_win' | 'who_win' | 'jest_win' | 'bluff_win' | 'shed_win' | 'puzzle' | 'arcade' | 'karaoke' | 'piano_ok' | 'piano_good' | 'piano_perfect' | 'pump_fix' | 'raid_exit' | 'round_win';
export const REWARDS: Record<Reward, number> = { chess_win: 60, checkers_win: 50, reversi_win: 40, gomoku_win: 40, sea_win: 40, kalah_win: 35, hex_win: 35, serve_perfect: 110, serve_ok: 45, tend_perfect: 110, tend_ok: 45, dishes: 40, ttt_win: 30, four_win: 40, pool_win: 60, hockey_win: 45, dice_win: 25, duel_win: 35, durak_win: 40, words_win: 30, codes_win: 35, quiz_win: 35, cities_win: 30, spy_win: 35, hang_win: 25, who_win: 25, jest_win: 30, bluff_win: 35, shed_win: 35, puzzle: 30, arcade: 35, karaoke: 70, piano_ok: 12, piano_good: 25, piano_perfect: 40, pump_fix: 120, raid_exit: 80, round_win: 60 };

export const NPC_NAMES = { female: ['Соломія', 'Катря', 'Дарина', 'Леся', 'Мар’яна', 'Зоряна', 'Юля'], male: ['Тарас', 'Богдан', 'Остап', 'Назар', 'Андрій', 'Левко', 'Максим'] };

/** One picture of an ad that rotates on the wall. Frame 1 is the ad itself; up to four more follow. */
export interface AdFrame { title: string; subtitle: string; image?: string | null; image_url?: string | null }
export interface Ad { slot: number; title: string; subtitle: string; image_url?: string | null; link_url?: string | null; color?: string; ends_at?: string | null; next_bid?: number; details?: string; frames?: AdFrame[] }
export const HOUSE_ADS: Ad[] = [
  { slot: 1, title: 'Тут може бути ваша реклама', subtitle: 'Рекламне місце №1', color: '#b3123d' },
  { slot: 2, title: 'Жива музика щоп’ятниці', subtitle: 'BarBoss, 20:00', color: '#23456b' },
  { slot: 3, title: 'Турнір із хрестиків-нуликів', subtitle: '30 ₴ за кожну перемогу', color: '#a8632a' },
  { slot: 4, title: 'Тут може бути ваша реклама', subtitle: 'Місце №4', color: '#2f4a3d' },
  { slot: 5, title: 'Караоке щовечора', subtitle: 'Підійдіть до мікрофона', color: '#5a2348' },
  { slot: 6, title: 'Зал росте разом із гостями', subtitle: 'За цією стіною ще столики', color: '#2f5f86' },
  { slot: 7, title: 'Тут може бути ваша реклама', subtitle: 'Автобусна зупинка', color: '#7a2b35' },
  { slot: 8, title: 'Тут може бути ваша реклама', subtitle: 'Інформаційна тумба', color: '#37614a' },
];
