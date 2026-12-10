import type { Gear, Upgradable } from '../game/upgrades';
import { sanitizeAppearance, type Appearance } from '../models/look';
import { normalizePassport, normalizeProfileDetails, type Passport, type ProfileDetails } from '../models/profile';
import type { Reward } from '../game/content';
import type { Book, Scale } from '../game/guestbook';
import { EMPTY_STATS, type PlayerStats } from '../game/ranks';
import { ApiError, post, rpc as call } from './api';
import type { PlayerMap } from '../models/playerMap';

export interface Profile extends ProfileDetails, Passport { welcomed: boolean; /** Confirmed 18+; true for everyone who gave an age. */ adult: boolean; wallet: number; /** A VIP player: a gem by the name. */ vip?: boolean; cigarettes: number; snack: number; coffee: number; pet_food: number; bag: Record<string, number>; /** Upgraded smoking things: item -> level. */ gear?: Gear; /** Задзеркалля: stars (never money), the ingredients found there, and the deepest room reached. */ stars?: number; finds?: Record<string, number>; maze_best?: number; appearance: Appearance | null; nick: string | null; aura: number; owned: string[]; /** The Telegram account proved by the Login Widget, if any. */ tg_username?: string | null; tg_id?: number | string | null; /** Where the player stood when they last left, kept by the server. */ last_spot?: { x: number; z: number; yaw: number } | null }
export interface PublicProfile { nick: string; aura: number; city: string; trait: string; appearance: Appearance; bio: string; hobbies: ProfileDetails['hobbies']; goals: ProfileDetails['goals']; socials: ProfileDetails['socials']; /** How the viewer and this player stand: friends, a request either way, or nothing. */ friend?: FriendState; /** What the server counts, for the level, badges and achievements. */ stats: PlayerStats; /** The viewer's own card. */ me?: boolean }
/** One guest on one day of the last 30, from the guest list. */
/** One of the best players of all time, as the walls of the stair hall show them. */
export interface Legend { place: number; nick: string; aura: number; vip: boolean; look: Appearance; since: string; game: string | null; best: number | null }
export interface PastGuest { day: string; nick: string; aura: number; vip: boolean; at: string; look: Appearance }
/** 'yes' friends, 'out' I asked, 'in' they asked me. */
export type FriendState = 'none' | 'out' | 'in' | 'yes';
/** One row of the phone's friends list. `online` and `here` are told only for friends, never for requests. */
export interface Friend { id: string; nick: string; aura: number; vip: boolean; state: Exclude<FriendState, 'none'>; online: boolean; here: boolean }
/** The bar's own money and glasses. */
export interface House { till: number; dirty: number; glasses: number; sold: number; wages: number; washed: number; per_glass: number }
export type Stock = 'cigarettes' | 'snack' | 'coffee' | 'pet_food';


/** What the server refused, in words. */
export const refusal = (code: string): string => MESSAGES[code] ?? 'Бар не зміг налити напій';
const MESSAGES: Record<string, string> = {
  telegram_bad: 'Telegram не підтвердив вхід. Спробуй ще раз.', last_link: 'Спершу прив’яжи пошту або Telegram: героя має бути чим повернути.', telegram_taken: 'Цей Telegram уже прив’язаний до іншого героя.', telegram_off: 'Прив’язка Telegram ще не налаштована.', telegram_unknown: 'До цього Telegram ще не прив’язаний жоден герой. Створи героя й прив’яжи його в кроці «Про тебе».',
  nick_taken: 'Цей нікнейм уже зайнятий', nick_wait: 'Нікнейм можна змінювати раз на добу', nick_rude: 'Такий нікнейм заборонено', nick_reserved: 'Цей нікнейм зарезервовано', nick_form: 'Неправильний нікнейм',
  bad_profile_bio: 'Опис має бути коротшим.', bad_profile_hobbies: 'Перевір вибрані захоплення.', bad_profile_goals: 'Перевір вибрані цілі.', bad_profile_socials: 'Додай безпечні HTTPS-посилання.', bad_passport_age: 'Вік має бути від 18 до 99.', bad_passport_city: 'Перевір назву міста.', bad_passport_trait: 'Обери характер.',
  profile_unavailable: 'Цей гравець уже не в залі.',
  friend_self: 'Себе в друзі не додають', friend_limit: 'На сьогодні досить запитів. Спробуйте завтра', friend_full: 'Список друзів повний', friend_gone: 'Цього запиту вже немає',
  review_new: 'Щоб залишити відгук, спершу створи героя', review_rude: 'Приберіть грубі слова з відгуку', review_link: 'У відгуку не можна лишати посилань і контактів', bad_review: 'Перевірте оцінку і текст відгуку',
  low_aura: 'Для цього замало аури', gone: 'Цього гравця вже немає поруч', aura_new: 'Ауру можна дарувати після 10 хвилин гри', aura_again: 'Ви вже дали цьому гравцю ауру сьогодні', aura_limit: 'На сьогодні все: 3 аури на добу', aura_self: 'Собі ауру не дають', far_bin: 'Бичок не долетів до урни', no_butt: 'Бичок уже викинуто', far_table: 'Склянка не на столі в мийній', glass_gone: 'Склянку вже поставили',
  no_glass: 'Чистих склянок немає. Помийте посуд за баром', no_dirty: 'Увесь посуд уже чистий',
  one_order: 'Ваше замовлення вже в черзі',
  no_beer: 'Пиво скінчилось: зламався насос',
  no_money: 'Не вистачає гривень', queue_full: 'У вас уже є дві пісні в черзі. Дочекайтеся однієї', no_hall: 'Зайдіть до зали, щоб замовити пісню', no_item: 'Цю пісню не можна замовити', song_gone: 'Цієї пісні вже немає в автоматі', no_preview: 'Для цієї пісні немає запису', no_season: 'Різдвяні пісні можна замовити лише взимку', no_stock: 'У вас цього немає', no_device: 'Спершу купіть пристрій для цього', have_it: 'Це у вас уже є', too_fast: 'Зачекайте трохи', bad_stake: 'Неправильна ставка', blocked: 'Цей профіль заблоковано', not_found: 'Оплату ще не підключено', no_find: 'Спершу знайдіть інгредієнт у Задзеркаллі', no_stars: 'Не вистачає зірок' };
async function rpc<T extends object = object>(fn: string, args: object = {}): Promise<Profile & T> {
  const p = await call<Profile & T>(fn, args).catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); });
  return { ...p, ...normalizeProfileDetails(p), ...normalizePassport(p), welcomed: (p as { welcomed?: boolean }).welcomed !== false, adult: (p as { adult?: boolean }).adult === true || normalizePassport(p).age !== null, appearance: p.appearance && sanitizeAppearance(p.appearance) };
}
async function rpcPost(path: string, input: object): Promise<Profile> {
  return asProfile(await post<Profile>(path, input).catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); }));
}
/** A profile as the server sent it, cleaned the same way as every other answer. */
export function asProfile(raw: object): Profile {
  const p = raw as Profile;
  return { ...p, ...normalizeProfileDetails(p), ...normalizePassport(p), welcomed: p.welcomed !== false, adult: p.adult === true || normalizePassport(p).age !== null, appearance: p.appearance && sanitizeAppearance(p.appearance) };
}
/** True while the cash machine may give play money. */
export let testMoney = false;

export const store = {
  async load(): Promise<Profile> {
    testMoney = (await post<{ testMoney: boolean }>('session', { ref: document.referrer, path: location.pathname, query: location.search }).catch(() => { throw new Error('Немає зв’язку з сервером'); })).testMoney;
    return rpc('my_profile');
  },
  /** The profile as saved, without opening a new visit. */
  profile: () => rpc('my_profile'),
  buy: (item: string) => rpc('buy_item', { item }),
  /** A cart: item id -> how many (1 to 9). One transaction on the server. */
  buyCart: (cart: Record<string, number>) => rpc('buy_cart', { cart }),
  /** Play money. With real players only a confirmed payment may add money, and no payment service is connected yet. */
  topUp: (amount: number) => rpc('top_up', { amount }),
  use: (stock: Stock) => rpc('use_item', { stock }),
  /** Takes one cigarette, heater stick or vape refill out of the pocket to light it; the server checks the device too. */
  lightUp: (kind: 'cig' | 'stick' | 'vape') => rpc('light_up', { kind }),
  /** One drink, snack or medicine from the bag. */
  useBag: (item: string) => rpc('use_bag', { item }),
  /** A secret cocktail: stars and one found ingredient, into the bag. */
  brew: (item: string) => rpc('brew_secret', { item }),
  house: () => call<House>('house_state'),
  reward: (kind: Reward) => rpc('claim_reward', { kind }),
  orderSong: (hit: number) => rpc('order_song', { hit }),
  dice: (stake: number) => rpc<{ mine: number; house: number }>('play_dice', { stake }),
  setNick: (nick: string) => rpc('set_nick', { nick }),
  buyWear: (item: string) => rpc('buy_wear', { item }),
  /** One level up for a smoking thing; `level` is the one shown on the button, so a second press buys nothing. */
  upgradeGear: (item: Upgradable, level: number) => rpc('upgrade_gear', { item, level }),
  /** The raid workbench: scrap kept and the levels bought; one level up for an upgrade (`level` as shown on the button). */
  raidBench: () => call<{ scrap: number; gear: unknown }>('my_raid'),
  raidUpgrade: (item: string, level: number) => rpc<{ scrap: number; gear: unknown }>('raid_upgrade', { item, level }),
  saveProfileDetails: (details: ProfileDetails) => rpc('save_profile_details', details),
  savePassport: (p: Passport) => rpc('save_passport', { age: p.age, city: p.city, trait: p.trait, place_id: p.place ?? null }),
  /** Whether this server has a login bot (otherwise Telegram buttons are hidden). */
  telegramOn: (): Promise<boolean> => post<{ bot: string | null }>('telegram/config', {}).then((r) => !!r.bot, () => false),
  unlinkTelegram: () => rpcPost('telegram/unlink', {}),
  /** The only thing the door asks: the player says they are 18 or older. */
  confirmAdult: () => rpc('confirm_adult'),
  /** The barman has said hello; the welcome is never shown again. */
  finishWelcome: () => rpc('finish_welcome'),
  /** Asked while typing a nickname. */
  /** The city to suggest from this device's address ('' when unknown). Never blocks the sign-up. */
  myCity: (): Promise<{ city: string; place: number | null }> => fetch('/api/place', { method: 'POST', credentials: 'same-origin', body: '{}' }).then((r) => (r.ok ? r.json() : {}) as Promise<{ city?: string; place?: number | null }>).then((j) => ({ city: typeof j.city === 'string' ? j.city : '', place: typeof j.place === 'number' ? j.place : null }), () => ({ city: '', place: null })),
  playerMap: (): Promise<PlayerMap> => fetch('/api/player-map').then((r) => { if (!r.ok) throw new Error('offline'); return r.json() as Promise<PlayerMap>; }),
  nickFree: (nick: string): Promise<{ free: boolean; why: string | null }> => fetch(`/api/nick-free?n=${encodeURIComponent(nick)}`).then((r) => r.json() as Promise<{ free: boolean; why: string | null }>).catch(() => ({ free: true, why: 'offline' })),
  /** A figure in the hall by its id, or any player by name. */
  async playerCard(target: string | { nick: string }): Promise<PublicProfile> {
    try {
      const card = await post<PublicProfile>('profile/card', typeof target === 'string' ? { target } : target);
      return { ...card, ...normalizeProfileDetails(card), appearance: sanitizeAppearance(card.appearance), stats: { ...EMPTY_STATS, ...card.stats } };
    } catch (e) {
      throw new Error(MESSAGES[e instanceof ApiError ? e.code : 'offline'] ?? 'Немає зв’язку з сервером');
    }
  },
  /** Who came in the last 30 days, a row per guest and day. */
  hallOfFame: (): Promise<Legend[]> => fetch('/api/hall-of-fame', { credentials: 'same-origin' }).then((r) => { if (!r.ok) throw new Error('offline'); return r.json() as Promise<Legend[]>; }).then((rows) => rows.map((g) => ({ ...g, look: sanitizeAppearance(g.look) }))),
  guests: (): Promise<PastGuest[]> => fetch('/api/guests', { credentials: 'same-origin' }).then((r) => { if (!r.ok) throw new Error('Немає зв’язку з сервером'); return r.json() as Promise<PastGuest[]>; }).then((rows) => rows.map((g) => ({ ...g, look: sanitizeAppearance(g.look) }))),
  /** +1 to a player in the same hall. */
  /** The guest book: read it, write my entry (it replaces the earlier one), or take it out. */
  book: () => call<Book>('guest_reviews').catch(() => { throw new Error('Книга відгуків зараз недоступна'); }),
  review: (scale: Scale, rating: number, note: string) => call<Book>('leave_review', { scale, rating, note }).catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); }),
  withdrawReview: () => call<Book>('withdraw_review').catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); }),
  /** Where the player put their glass down: the dish table in the scullery, or anywhere else. The server checks where they stand. */
  returnGlass: (place: 'tray' | 'floor') => call<{ aura: number; delta: number; why: 'tray' | 'floor' | 'early' | 'limit' }>('return_glass', { place }).catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); }),
  /** Where the butt of the cigarette just smoked ended up; the server decides what it does to the aura. */
  dropButt: (place: 'bin' | 'street', at: { x: number; z: number } | null) => call<{ aura: number; delta: number; why: 'bin' | 'street' | 'early' | 'limit' }>('drop_butt', { place, ...at }).catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); }),
  /** The officer fined the player for crossing on red; the server decides whether it holds and what it costs. */
  /** Friends: asked by the hall id of somebody nearby; answered and removed by the account id the list hands out. */
  friends: () => call<Friend[]>('my_friends').catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); }),
  askFriend: (target: string) => call<{ state: FriendState }>('friend_ask', { target }).then((r) => r.state, (e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); }),
  answerFriend: (other: string, yes: boolean) => call<Friend[]>('friend_answer', { other, yes }).catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); }),
  removeFriend: (other: string) => call<Friend[]>('friend_remove', { other }).catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); }),
  giveAura: (target: string) => call<{ aura: number }>('give_aura', { target }).catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); }),
  saveAppearance: (look: Appearance) => rpc('save_appearance', { look }),
};
