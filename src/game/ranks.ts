/** Aura rules, levels, badges and achievements. The server applies the aura rules; the rest is worked out from the numbers the server counts. */

/** What changes a player's aura without another player's say. `cap`: how many times in 24 hours it counts. */
export interface AuraRule { delta: number; cap: number; label: string }
export const AURA: Record<string, AuraRule> = {
  visit_day: { delta: 1, cap: 1, label: 'Зайти в бар (раз на добу)' },
  served: { delta: 1, cap: 5, label: 'Подати коктейль точно за рецептом' },
  dishes_washed: { delta: 1, cap: 5, label: 'Вимити посуд' },
  song_sung: { delta: 2, cap: 3, label: 'Доспівати пісню в караоке' },
  piano_played: { delta: 1, cap: 3, label: 'Зіграти мелодію на піаніно' },
  game_won: { delta: 2, cap: 5, label: 'Виграти гру в людини чи бармена' },
  match_played: { delta: 1, cap: 5, label: 'Дограти партію до кінця' },
  pet_fed: { delta: 1, cap: 3, label: 'Погодувати кота чи улюбленця' },
  friend_made: { delta: 2, cap: 3, label: 'Подружитися з гравцем' },
  review_left: { delta: 2, cap: 1, label: 'Залишити відгук про бар' },
  invite_joined: { delta: 5, cap: 5, label: 'Привести друга, який створив персонажа' },
  explore: { delta: 1, cap: 1, label: 'Піднятися в Haven чи спуститися в Hell' },
  match_left: { delta: -2, cap: 3, label: 'Кинути партію посеред гри' },
  table_left: { delta: -1, cap: 3, label: 'Встати з-за столу посеред гри' },
  chat_flood: { delta: -1, cap: 3, label: 'Засипати чат повідомленнями' },
};
/** Rules the database keeps itself (migrations 004, 032, 037), listed for the guide. */
export const AURA_FIXED: [string, number][] = [
  ['Інший гравець дає +1 ауру', 1], ['Склянка на столі в мийній', 2], ['Бичок в урні', 2], ['Склянку лишили не в мийній', -3], ['Бичок на тротуарі', -5],
];

/** What the server counts about one player. */
export interface PlayerStats {
  acts: Record<string, number>; days: number; visits: number; friends: number; invited: number; given: number; wins: Record<string, number>;
  glasses: number; butts: number; reviewed: boolean; room: boolean; owned: number; aura: number; since: string; vip: boolean; admin: boolean;
}
export const EMPTY_STATS: PlayerStats = { acts: {}, days: 0, visits: 0, friends: 0, invited: 0, given: 0, wins: {}, glasses: 0, butts: 0, reviewed: false, room: false, owned: 0, aura: 0, since: '', vip: false, admin: false };

/** Ukrainian plural: 1 коктейль, 2 коктейлі, 5 коктейлів. */
export const plural = (n: number, [one, few, many]: readonly [string, string, string]) => {
  const t = n % 100, u = n % 10;
  return t > 10 && t < 20 ? many : u === 1 ? one : u >= 2 && u <= 4 ? few : many;
};
const daysSince = (iso: string, now: number) => { const t = Date.parse(iso); return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / 86_400_000)) : 0; };

/** One counted thing and the steps at which it gives an achievement. */
interface Track { id: string; title: string; verb: string; noun: readonly [string, string, string]; steps: number[]; of: (s: PlayerStats, now: number) => number }
const act = (k: string) => (s: PlayerStats) => s.acts[k] ?? 0;
const TRACKS: Track[] = [
  { id: 'cocktail', title: 'Гурман', verb: 'Випити', noun: ['коктейль', 'коктейлі', 'коктейлів'], steps: [1, 10, 50, 200, 1000], of: act('cocktail') },
  { id: 'coffee', title: 'Кавоман', verb: 'Випити', noun: ['каву', 'кави', 'кав'], steps: [1, 10, 50, 200], of: act('coffee') },
  { id: 'soft', title: 'Тверезий вечір', verb: 'Випити', noun: ['напій із сумки', 'напої із сумки', 'напоїв із сумки'], steps: [1, 10, 50, 200], of: act('soft_drink') },
  { id: 'snack', title: 'Ласун', verb: 'З’їсти', noun: ['грінку', 'грінки', 'грінок'], steps: [1, 10, 50, 200], of: act('snack') },
  { id: 'smoke', title: 'Перекур', verb: 'Викурити', noun: ['цигарку', 'цигарки', 'цигарок'], steps: [1, 10, 50, 200], of: act('cigarette') },
  { id: 'butts', title: 'Чисті вулиці', verb: 'Кинути в урну', noun: ['бичок', 'бички', 'бичків'], steps: [1, 10, 50, 200], of: (s) => s.butts },
  { id: 'glasses', title: 'Порядок у мийній', verb: 'Віднести', noun: ['склянку', 'склянки', 'склянок'], steps: [1, 10, 50, 200], of: (s) => s.glasses },
  { id: 'dishes', title: 'Посудомийник', verb: 'Вимити посуд', noun: ['раз', 'рази', 'разів'], steps: [1, 10, 50, 200, 1000], of: act('dishes_washed') },
  { id: 'served', title: 'Бармен', verb: 'Подати точно', noun: ['коктейль', 'коктейлі', 'коктейлів'], steps: [1, 10, 50, 200, 1000], of: act('served') },
  { id: 'sing', title: 'Голос бару', verb: 'Доспівати', noun: ['пісню', 'пісні', 'пісень'], steps: [1, 5, 25, 100, 500], of: act('song_sung') },
  { id: 'order', title: 'Діджей', verb: 'Замовити', noun: ['пісню', 'пісні', 'пісень'], steps: [1, 10, 50, 200], of: act('song_ordered') },
  { id: 'piano', title: 'Піаніст', verb: 'Зіграти', noun: ['мелодію', 'мелодії', 'мелодій'], steps: [1, 10, 50, 200], of: act('piano_played') },
  { id: 'win', title: 'Переможець', verb: 'Виграти', noun: ['гру', 'гри', 'ігор'], steps: [1, 10, 50, 200, 1000], of: act('game_won') },
  { id: 'match', title: 'Гравець', verb: 'Дограти', noun: ['партію', 'партії', 'партій'], steps: [1, 10, 50, 200, 500], of: act('match_played') },
  { id: 'ttt', title: 'Хрестики-нулики', verb: 'Виграти в хрестики-нулики', noun: ['раз', 'рази', 'разів'], steps: [1, 10, 50], of: (s) => s.wins.ttt ?? 0 },
  { id: 'four', title: 'Чотири в ряд', verb: 'Виграти в «Чотири в ряд»', noun: ['раз', 'рази', 'разів'], steps: [1, 10, 50], of: (s) => s.wins.four ?? 0 },
  { id: 'pool', title: 'Більярдист', verb: 'Виграти в більярд', noun: ['раз', 'рази', 'разів'], steps: [1, 10, 50], of: (s) => s.wins.pool ?? 0 },
  { id: 'hockey', title: 'Хокеїст', verb: 'Виграти в хокей', noun: ['раз', 'рази', 'разів'], steps: [1, 10, 50], of: (s) => s.wins.hockey ?? 0 },
  { id: 'dice', title: 'Азартний', verb: 'Кинути кості', noun: ['раз', 'рази', 'разів'], steps: [1, 10, 100, 500], of: act('dice') },
  { id: 'pets', title: 'Друг тварин', verb: 'Погодувати', noun: ['тварину', 'тварини', 'тварин'], steps: [1, 10, 50, 200], of: act('pet_fed') },
  { id: 'upper', title: 'Haven', verb: 'Піднятися в Haven', noun: ['раз', 'рази', 'разів'], steps: [1, 10, 50], of: act('floor_upper') },
  { id: 'cellar', title: 'Hell', verb: 'Спуститися в Hell', noun: ['раз', 'рази', 'разів'], steps: [1, 10, 50], of: act('floor_basement') },
  { id: 'maze', title: 'Мандрівник Задзеркалля', verb: 'Пройти в Задзеркаллі', noun: ['кімнату', 'кімнати', 'кімнат'], steps: [10, 50, 200, 1000], of: act('maze_room') },
  { id: 'finds', title: 'Шукач', verb: 'Знайти в Задзеркаллі', noun: ['річ', 'речі', 'речей'], steps: [1, 25, 100, 500], of: act('maze_find') },
  { id: 'stars', title: 'Зоряний', verb: 'Підібрати', noun: ['зірку', 'зірки', 'зірок'], steps: [1, 10, 50], of: act('find_star') },
  { id: 'secret', title: 'Таємний рецепт', verb: 'Випити', noun: ['таємний коктейль', 'таємні коктейлі', 'таємних коктейлів'], steps: [1, 10, 50], of: act('secret_cocktail') },
  { id: 'shop', title: 'Покупець', verb: 'Купити', noun: ['річ', 'речі', 'речей'], steps: [1, 10, 50, 200], of: act('purchase') },
  { id: 'wardrobe', title: 'Модник', verb: 'Мати в шафі', noun: ['річ', 'речі', 'речей'], steps: [1, 5, 15, 30], of: (s) => s.owned },
  { id: 'days', title: 'Завсідник', verb: 'Заходити в бар', noun: ['день', 'дні', 'днів'], steps: [1, 3, 7, 30, 100, 365], of: (s) => s.days },
  { id: 'visits', title: 'Відвідувач', verb: 'Зайти в бар', noun: ['раз', 'рази', 'разів'], steps: [10, 50, 200, 1000], of: (s) => s.visits },
  { id: 'friends', title: 'Душа компанії', verb: 'Мати', noun: ['друга', 'друзів', 'друзів'], steps: [1, 5, 15, 50], of: (s) => s.friends },
  { id: 'invite', title: 'Амбасадор', verb: 'Привести', noun: ['друга', 'друзів', 'друзів'], steps: [1, 3, 10, 30], of: (s) => s.invited },
  { id: 'aura', title: 'Аура', verb: 'Набрати', noun: ['ауру', 'аури', 'аури'], steps: [5, 10, 25, 50, 100, 250, 500, 1000], of: (s) => s.aura },
  { id: 'given', title: 'Щедра душа', verb: 'Подарувати', noun: ['ауру', 'аури', 'аур'], steps: [1, 10, 50, 200], of: (s) => s.given },
  { id: 'age', title: 'Старожил', verb: 'Бути з баром', noun: ['день', 'дні', 'днів'], steps: [7, 30, 90, 365], of: (s, now) => daysSince(s.since, now) },
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
/** One-off achievements that are not a count. */
const SINGLES: { id: string; title: string; text: string; got: (s: PlayerStats) => boolean }[] = [
  { id: 'explorer', title: 'Дослідник', text: 'Побувати в Haven і в Hell', got: (s) => !!s.acts.floor_upper && !!s.acts.floor_basement },
  { id: 'critic', title: 'Критик', text: 'Залишити відгук у книзі відгуків', got: (s) => s.reviewed },
  { id: 'host', title: 'Господар', text: 'Створити власну кімнату', got: (s) => s.room },
  { id: 'vip', title: 'VIP', text: 'Отримати статус VIP', got: (s) => s.vip },
  { id: 'all_games', title: 'Майстер ігор', text: 'Виграти в хрестики-нулики, «Чотири в ряд», більярд і хокей', got: (s) => ['ttt', 'four', 'pool', 'hockey'].every((g) => (s.wins[g] ?? 0) > 0) },
  { id: 'clean', title: 'Зразковий гість', text: 'Віднести 10 склянок і кинути в урну 10 бичків', got: (s) => s.glasses >= 10 && s.butts >= 10 },
  { id: 'chest', title: 'Золота кімната', text: 'Відкрити скриню золотої кімнати в Задзеркаллі', got: (s) => !!s.acts.find_chest },
  { id: 'stash', title: 'Слідами кота', text: 'Знайти схованку кота в Задзеркаллі', got: (s) => !!s.acts.find_stash },
  { id: 'flip', title: 'Догори дриґом', text: 'Зайти в перевернуту кімнату Задзеркалля', got: (s) => !!s.acts.maze_flip },
  { id: 'pantry', title: 'Повна комора', text: 'Знайти всі п’ять інгредієнтів Задзеркалля', got: (s) => ['star-cherry', 'silver-mint', 'night-lime', 'fire-pepper', 'gold-honey'].every((k) => !!s.acts[`find_${k}`]) },
  { id: 'plumber', title: 'Сантехнік', text: 'Принести з підвалу деталь і полагодити пивний насос', got: (s) => !!s.acts.pump_fixed },
  { id: 'raider', title: 'Рейдер', text: 'Вийти живим із рейду в Задзеркаллі', got: (s) => (s.acts.raid_exit ?? 0) >= 1 },
  { id: 'raid_veteran', title: 'Ветеран рейдів', text: 'Вийти живим із десяти рейдів', got: (s) => (s.acts.raid_exit ?? 0) >= 10 },
  { id: 'duelist', title: 'Дуелянт', text: 'Збити в рейді трьох гравців або ботів', got: (s) => (s.acts.raid_kill ?? 0) >= 3 },
  { id: 'all_round', title: 'На всі руки', text: 'Співати, грати на піаніно, мити посуд і подавати коктейлі', got: (s) => ['song_sung', 'piano_played', 'dishes_washed', 'served'].every((k) => (s.acts[k] ?? 0) > 0) },
];

/** `icon`: which picture it gets (the counted thing, or the one-off's own id); `tier`: its step on that count, 0 for one-offs. */
export interface Achievement { id: string; title: string; text: string; got: boolean; have: number; need: number; icon: string; tier: number }
/** Every achievement there is, earned or not, in the order of the guide. */
export function achievements(s: PlayerStats, now = Date.now()): Achievement[] {
  const out: Achievement[] = [];
  for (const t of TRACKS) {
    const have = t.of(s, now);
    t.steps.forEach((need, i) => out.push({ id: `${t.id}_${need}`, title: t.steps.length > 1 ? `${t.title} ${ROMAN[i]}` : t.title, text: `${t.verb} ${need} ${plural(need, t.noun)}`, got: have >= need, have: Math.min(have, need), need, icon: t.id, tier: i + 1 }));
  }
  for (const x of SINGLES) { const got = x.got(s); out.push({ id: x.id, title: x.title, text: x.text, got, have: +got, need: 1, icon: x.id, tier: 0 }); }
  return out;
}
/** The achievements of the raid in Задзеркалля, for the filter on the achievements page. */
export const RAID_ACHIEVEMENTS = ['raider', 'raid_veteran', 'duelist'];
export const ACHIEVEMENT_COUNT = achievements(EMPTY_STATS).length;

/** Experience: every achievement, every day in the bar and the aura count. */
export const xpOf = (s: PlayerStats, now = Date.now()) => achievements(s, now).filter((a) => a.got).length * 20 + s.days * 10 + s.aura * 2;
/** Level n needs 25·n·(n−1) experience: 50 for level 2, 150 for 3, 300 for 4… */
export const XP_FOR = (n: number) => 25 * n * (n - 1);
export function levelOf(xp: number): { level: number; from: number; to: number } {
  let n = 1;
  while (xp >= XP_FOR(n + 1)) n++;
  return { level: n, from: XP_FOR(n), to: XP_FOR(n + 1) };
}
/** The name of a level: the last title at or below it. */
export const LEVEL_TITLES: [number, string][] = [[1, 'Новенький'], [3, 'Гість'], [5, 'Завсідник'], [10, 'Свій у барі'], [15, 'Душа компанії'], [20, 'Легенда бару'], [30, 'Бос бару']];
export const levelTitle = (level: number) => LEVEL_TITLES.filter(([n]) => n <= level).at(-1)![1];

export type BadgeId = 'admin' | 'vip' | 'newcomer' | 'regular' | 'friendly' | 'singer' | 'champion' | 'ambassador' | 'star';
export const BADGES: Record<BadgeId, { label: string; text: string }> = {
  admin: { label: 'Адмін', text: 'Веде бар' },
  vip: { label: 'VIP', text: 'Особливий гість' },
  newcomer: { label: 'Новачок', text: 'У барі менше 7 днів' },
  regular: { label: 'Завсідник', text: 'Заходив у бар 10 днів і більше' },
  friendly: { label: 'Душа компанії', text: '10 друзів і більше' },
  singer: { label: 'Співак', text: '25 пісень у караоке' },
  champion: { label: 'Чемпіон', text: '50 перемог' },
  ambassador: { label: 'Амбасадор', text: 'Привів 3 друзів' },
  star: { label: 'Зірка', text: '100 аури і більше' },
};
/** The roles a player carries, most important first. */
export function badgesOf(s: PlayerStats, now = Date.now()): BadgeId[] {
  const all: [BadgeId, boolean][] = [
    ['admin', s.admin], ['vip', s.vip], ['newcomer', daysSince(s.since, now) < 7], ['regular', s.days >= 10], ['friendly', s.friends >= 10],
    ['singer', (s.acts.song_sung ?? 0) >= 25], ['champion', (s.acts.game_won ?? 0) >= 50], ['ambassador', s.invited >= 3], ['star', s.aura >= 100],
  ];
  return all.filter(([, on]) => on).map(([id]) => id);
}

/** What the player sees when their aura changes, and nothing else: "+2 аури", "−3 аури". */
export const auraLine = (d: number) => `${d > 0 ? '+' : '−'}${Math.abs(d)} ${plural(Math.abs(d), ['аура', 'аури', 'аур'])}`;

/** The best of what was earned, for a profile: the highest step of each count and every one-off, the rarest first. */
export function topAchievements(list: Achievement[], n: number): Achievement[] {
  const best = new Map<string, Achievement>();
  for (const a of list) if (a.got && (best.get(a.icon)?.tier ?? -1) < a.tier) best.set(a.icon, a);
  return [...best.values()].sort((a, b) => (b.tier || 3) - (a.tier || 3) || b.need - a.need).slice(0, n);
}
