export const MAX_BIO_LENGTH = 180;
export const MAX_HOBBIES = 5;
/** Up to two hobbies the player writes himself. Stored in the same list as `~Текст`; the database and the server check the form and rude words. */
export const MAX_CUSTOM_HOBBIES = 2;
export const CUSTOM_HOBBY = /^[A-Za-zЀ-ӿ][A-Za-zЀ-ӿ '’-]{1,19}$/;
export type CustomHobby = `~${string}`;
export const isCustomHobby = (h: string): h is CustomHobby => h.startsWith('~') && CUSTOM_HOBBY.test(h.slice(1));
export const customHobby = (text: string): CustomHobby | null => { const t = text.trim().replace(/\s+/g, ' '); return CUSTOM_HOBBY.test(t) ? `~${t}` : null; };

export const MAX_SOCIAL_LINKS = 4;

/** Hobbies in titled groups, so thirty options stay easy to scan. The ids are also the whitelist in migration 035. */
export const HOBBY_GROUPS = [
  ['Бар і вечір', [['cocktails', 'Коктейлі'], ['wine', 'Вино'], ['craftbeer', 'Крафтове пиво'], ['karaoke', 'Караоке'], ['music', 'Музика'], ['dance', 'Танці']]],
  ['Ігри й розваги', [['games', 'Ігри'], ['dice', 'Кубики'], ['boardgames', 'Настолки'], ['quiz', 'Квізи'], ['videogames', 'Відеоігри'], ['movies', 'Кіно']]],
  ['Творчість', [['art', 'Мистецтво'], ['photo', 'Фото'], ['books', 'Книжки'], ['writing', 'Писати'], ['crafts', 'Рукоділля'], ['fashion', 'Мода']]],
  ['Рух і спорт', [['sports', 'Спорт'], ['gym', 'Зал'], ['running', 'Біг'], ['cycling', 'Велосипеди'], ['hiking', 'Походи']]],
  ['Життя', [['travel', 'Подорожі'], ['animals', 'Тварини'], ['cooking', 'Кухня'], ['coffee', 'Кава'], ['tech', 'Технології'], ['cars', 'Авто'], ['volunteering', 'Волонтерство']]],
] as const;
export const HOBBIES = HOBBY_GROUPS.flatMap(([, list]) => [...list]) as unknown as readonly (readonly [Hobby, string])[];

/** What the player is looking for here: up to two. Shown on the player card. */
export const MAX_GOALS = 2;
export const GOALS = [
  ['friends', 'Нові друзі', 'Познайомитися з людьми з усієї країни'],
  ['company', 'Компанія для ігор', 'Кубики, настолки й квізи з кимось на вечір'],
  ['karaoke', 'Співати караоке', 'Знайти дует або публіку'],
  ['talk', 'Розмови й спілкування', 'Просто поговорити в хорошій компанії'],
  ['dating', 'Знайомства й побачення', 'Відкритий до романтики'],
] as const;
export type Goal = (typeof GOALS)[number][0];

export const SOCIAL_PLATFORMS = [
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['telegram', 'Telegram'],
  ['discord', 'Discord'],
  ['youtube', 'YouTube'],
  ['website', 'Сайт'],
] as const;

export type Hobby = (typeof HOBBY_GROUPS)[number][1][number][0];
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number][0];
export interface SocialLink { platform: SocialPlatform; url: string }
export const hobbyLabel = (id: string): string => (isCustomHobby(id) ? id.slice(1) : HOBBIES.find(([h]) => h === id)?.[1] ?? id);
export interface ProfileDetails { bio: string; hobbies: (Hobby | CustomHobby)[]; goals: Goal[]; socials: SocialLink[]; share_socials: boolean }

/** Also the starting value of a whole profile in stories and before the server answers. */
export const EMPTY_PROFILE_DETAILS: ProfileDetails & Passport & { welcomed: boolean; adult: boolean } = { bio: '', hobbies: [], goals: [], socials: [], share_socials: false, age: null, city: '', trait: '', welcomed: true, adult: false};

export function isSafeSocialUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password && value.length <= 240;
  } catch { return false; }
}

export function normalizeProfileDetails(raw: unknown): ProfileDetails {
  const value = typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : {};
  const bio = typeof value.bio === 'string' ? value.bio.trim().slice(0, MAX_BIO_LENGTH) : '';
  const hobbyIds = new Set(HOBBIES.map(([id]) => id));
  const list = Array.isArray(value.hobbies) ? [...new Set(value.hobbies.filter((h): h is string => typeof h === 'string'))] : [];
  const hobbies = [...list.filter((h): h is Hobby => hobbyIds.has(h as Hobby)), ...list.filter(isCustomHobby).slice(0, MAX_CUSTOM_HOBBIES)].slice(0, MAX_HOBBIES);
  const platforms = new Set(SOCIAL_PLATFORMS.map(([id]) => id));
  const seen = new Set<SocialPlatform>();
  const socials = Array.isArray(value.socials) ? value.socials.flatMap((item): SocialLink[] => {
    if (typeof item !== 'object' || item === null) return [];
    const link = item as Record<string, unknown>;
    if (typeof link.platform !== 'string' || !platforms.has(link.platform as SocialPlatform)) return [];
    const platform = link.platform as SocialPlatform;
    if (seen.has(platform) || typeof link.url !== 'string' || link.url.length > 240) return [];
    try {
      const url = new URL(link.url);
      if (!isSafeSocialUrl(link.url)) return [];
      seen.add(platform);
      return [{ platform, url: url.href }];
    } catch { return []; }
  }).slice(0, MAX_SOCIAL_LINKS) : [];
  const goalIds = new Set<string>(GOALS.map(([id]) => id));
  const goals = Array.isArray(value.goals) ? [...new Set(value.goals.filter((g): g is Goal => typeof g === 'string' && goalIds.has(g)))].slice(0, MAX_GOALS) : [];
  return { bio, hobbies, goals, socials, share_socials: value.share_socials === true };
}

/** What the ID card says about the player. Age is a number, never a birth date. */
export const MIN_AGE = 18, MAX_AGE = 99;
export const TRAITS = [
  ['soul', 'Душа компанії', 'Знайомиться з усіма й не дає нудьгувати'],
  ['observer', 'Тихий спостерігач', 'Слухає, помічає, говорить рідко, але влучно'],
  ['joker', 'Жартівник', 'Завжди має історію або каламбур напоготові'],
  ['dreamer', 'Мрійник', 'Витає в хмарах і складає плани на вечір'],
  ['boss', 'Босс', 'Знає, чого хоче, і замовляє за всіх'],
  ['rebel', 'Бунтар', 'Любить гучну музику й нестандартні рішення'],
] as const;
export const CITIES = ['Київ', 'Харків', 'Одеса', 'Дніпро', 'Львів', 'Запоріжжя', 'Кривий Ріг', 'Миколаїв', 'Вінниця', 'Полтава', 'Чернігів', 'Черкаси', 'Суми', 'Житомир', 'Хмельницький', 'Рівне', 'Івано-Франківськ', 'Тернопіль', 'Луцьк', 'Ужгород', 'Чернівці', 'Кропивницький', 'Херсон', 'Маріуполь', 'Кременчук', 'Біла Церква', 'Бровари', 'Ірпінь', 'Бердянськ', 'Мелітополь', 'Краматорськ', 'Слов’янськ', 'Нікополь', 'Умань', 'Кам’янець-Подільський', 'Мукачево', 'Дрогобич', 'Коломия', 'Ніжин', 'Буча'] as const;
/** How a lookup service spells some of them in English. Anything not here is matched by its plain name. */
const CITY_EN: Record<string, string> = { kyiv: 'Київ', kiev: 'Київ', kharkiv: 'Харків', odesa: 'Одеса', odessa: 'Одеса', dnipro: 'Дніпро', dnipropetrovsk: 'Дніпро', lviv: 'Львів', zaporizhzhia: 'Запоріжжя', zaporozhye: 'Запоріжжя', zaporizhia: 'Запоріжжя', 'kryvyi rih': 'Кривий Ріг', 'kryvyy rih': 'Кривий Ріг', mykolaiv: 'Миколаїв', nikolaev: 'Миколаїв', vinnytsia: 'Вінниця', vinnitsa: 'Вінниця', poltava: 'Полтава', chernihiv: 'Чернігів', cherkasy: 'Черкаси', sumy: 'Суми', zhytomyr: 'Житомир', khmelnytskyi: 'Хмельницький', khmelnitskiy: 'Хмельницький', rivne: 'Рівне', 'ivano-frankivsk': 'Івано-Франківськ', ternopil: 'Тернопіль', lutsk: 'Луцьк', uzhhorod: 'Ужгород', chernivtsi: 'Чернівці', kropyvnytskyi: 'Кропивницький', kirovohrad: 'Кропивницький', kherson: 'Херсон', mariupol: 'Маріуполь', kremenchuk: 'Кременчук', 'bila tserkva': 'Біла Церква', brovary: 'Бровари', irpin: 'Ірпінь', berdyansk: 'Бердянськ', melitopol: 'Мелітополь', kramatorsk: 'Краматорськ', sloviansk: 'Слов’янськ', nikopol: 'Нікополь', uman: 'Умань', 'kamianets-podilskyi': 'Кам’янець-Подільський', mukachevo: 'Мукачево', drohobych: 'Дрогобич', kolomyia: 'Коломия', nizhyn: 'Ніжин', bucha: 'Буча' };
/** The listed Ukrainian name of a city written in English or Ukrainian, or '' when it is not one of ours. */
export const cityUk = (name: unknown): string => {
  if (typeof name !== 'string') return '';
  const n = name.trim().toLowerCase();
  return CITY_EN[n] ?? CITIES.find((c) => c.toLowerCase() === n) ?? '';
};
export type Trait = (typeof TRAITS)[number][0];
/** `place` is the id of the settlement picked from the list (server/data/places.json); empty for an older free-text city. */
export interface Passport { age: number | null; city: string; trait: Trait | ''; place?: number | null }
export const EMPTY_PASSPORT: Passport = { age: null, city: '', trait: '', place: null };
export const CITY_FORM = /^[A-Za-zЀ-ӿ][A-Za-zЀ-ӿ '’.-]{0,29}$/;
/** What saving a passport needs: an age of 18 or more. City and character may be skipped (empty), but a city that is typed must be well formed. */
export const passportReady = (p: Passport): boolean => p.age !== null && p.age >= MIN_AGE && p.age <= MAX_AGE && (!p.city.trim() || CITY_FORM.test(p.city.trim()));

export function normalizePassport(raw: unknown): Passport {
  const v = typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : {};
  const age = Number.isInteger(v.age) && (v.age as number) >= MIN_AGE && (v.age as number) <= MAX_AGE ? v.age as number : null;
  const city = typeof v.city === 'string' && (v.city === '' || CITY_FORM.test(v.city)) ? v.city : '';
  const trait = TRAITS.find(([id]) => id === v.trait)?.[0] ?? '';
  const id = v.place_id ?? v.place, place = Number.isInteger(id) && (id as number) > 0 ? id as number : null;
  return { age, city, trait, place: city && place ? place : null };
}
