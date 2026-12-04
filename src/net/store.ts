import { sanitizeAppearance, type Appearance } from '../models/look';
import type { Reward } from '../game/content';
import { ApiError, post, rpc as call } from './api';

export interface Profile { wallet: number; cigarettes: number; snack: number; coffee: number; pet_food: number; appearance: Appearance | null; nick: string | null; aura: number; owned: string[] }
/** The bar's own money and glasses. */
export interface House { till: number; dirty: number; glasses: number; sold: number; wages: number; washed: number; per_glass: number }
export type Stock = 'cigarettes' | 'snack' | 'coffee' | 'pet_food';


const MESSAGES: Record<string, string> = {
  nick_taken: 'Цей нікнейм уже зайнятий', nick_wait: 'Нікнейм можна змінювати раз на 60 днів', nick_rude: 'Такий нікнейм заборонено', nick_reserved: 'Цей нікнейм зарезервовано', nick_form: 'Неправильний нікнейм',
  low_aura: 'Для цього замало аури', gone: 'Цього гравця вже немає поруч', aura_new: 'Ауру можна дарувати після 10 хвилин гри', aura_again: 'Ви вже дали цьому гравцю ауру сьогодні', aura_limit: 'На сьогодні все: 3 аури на добу', aura_self: 'Собі ауру не дають',
  no_glass: 'Чистих склянок немає. Помийте посуд за баром', no_dirty: 'Увесь посуд уже чистий',
  no_money: 'Не вистачає гривень', queue_full: 'У вас уже є дві пісні в черзі. Дочекайтеся однієї', no_hall: 'Зайдіть до зали, щоб замовити пісню', no_item: 'Цю пісню не можна замовити', no_stock: 'У вас цього немає', too_fast: 'Зачекайте трохи', bad_stake: 'Неправильна ставка', blocked: 'Цей профіль заблоковано', not_found: 'Оплату ще не підключено' };
async function rpc<T extends object = object>(fn: string, args: object = {}): Promise<Profile & T> {
  const p = await call<Profile & T>(fn, args).catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); });
  return { ...p, appearance: p.appearance && sanitizeAppearance(p.appearance) };
}
/** True while the cash machine may give play money. */
export let testMoney = false;

export const store = {
  async load(): Promise<Profile> {
    testMoney = (await post<{ testMoney: boolean }>('session').catch(() => { throw new Error('Немає зв’язку з сервером'); })).testMoney;
    return rpc('my_profile');
  },
  buy: (item: string) => rpc('buy_item', { item }),
  /** Play money. With real players only a confirmed payment may add money, and no payment service is connected yet. */
  topUp: (amount: number) => rpc('top_up', { amount }),
  use: (stock: Stock) => rpc('use_item', { stock }),
  house: () => call<House>('house_state'),
  reward: (kind: Reward) => rpc('claim_reward', { kind }),
  orderSong: (hit: number) => rpc('order_song', { hit }),
  dice: (stake: number) => rpc<{ mine: number; house: number }>('play_dice', { stake }),
  setNick: (nick: string) => rpc('set_nick', { nick }),
  buyWear: (item: string) => rpc('buy_wear', { item }),
  /** +1 to a player in the same hall. */
  giveAura: (target: string) => call<{ aura: number }>('give_aura', { target }).catch((e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Немає зв’язку з сервером'); }),
  saveAppearance: (look: Appearance) => rpc('save_appearance', { look }),
};
