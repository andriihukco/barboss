import type { Bid, BidStatus, Slot } from '../game/auction';
import { picture, post, rpc as call, type ApiError } from '../net/api';
import type { InteriorConfig } from '../game/interior-style';
import type { PlanConfig } from '../game/plan-types';
import type { Growth } from '../game/growth';

export interface User { id: string; name: string; wallet: number; blocked: boolean; created_at: string; seen_at: string; hall: number | null }
export interface Visit { id: number; name: string; device: string; kind: string; place: string; first: boolean; created_at: string; players_on_ip: number }
export interface Person { id: string; name: string; wallet: number; blocked: boolean; is_admin: boolean; registered: boolean; created_at: string; seen_at: string; visits: number; hall: number | null }
export interface People { total: number; rows: Person[] }
export type PeopleKind = 'all' | 'registered' | 'guest' | 'admin' | 'blocked';
export interface Stats { players: number; registered: number; admins: number; blocked: number; new_today: number; new_week: number; active_today: number; active_week: number; returning_week: number; visits_week: number; wallets: number; income: number; income_week: number; bids_waiting: number; bids_live: number; days: { day: string; joined: number; active: number }[] }
export interface PlanSlot { slot: number; name: string; config: PlanConfig }
export interface Plans { plans: PlanSlot[]; growth: Growth; players: number }
export interface Overview { users: number; today: number; income: number; halls: { hall: number; people: number }[]; online?: { id: string; nick: string; hall: number; mic: boolean }[]; slots: Slot[] }
/** What guests did: counts all time and since midnight, by kind of act. */
export interface Activity { guests_all: number; guests_today: number; kinds: Record<string, { all: number; today: number }> }

const MESSAGES: Record<string, string> = { bad_plan: 'План не прийнято: щось у ньому не так', blocked_plan: 'До якогось місця чи автомата не можна дійти: звільніть прохід', not_admin: 'Увійдіть ще раз', bad_step: 'Статус уже змінився. Оновіть сторінку', bad_password: 'Неправильний пароль', bad_pin: 'Невірний код', no_admin: 'На сервері не задано ADMIN_PASSWORD', too_fast: 'Забагато спроб. Зачекайте 15 хвилин', bad_interior_settings: 'Налаштування інтер’єру некоректні', weak_password: 'Пароль має бути від 10 до 100 символів', bad_pin_format: 'Код: дві латинські літери і дві цифри, наприклад AB12', nothing_to_change: 'Нічого не змінено: введіть новий пароль або код', bad_theme: 'Не вдалося змінити тему', bad_growth: 'Налаштування зростання некоректні', no_player: 'Гравця не знайдено', bad_role: 'Не вдалося змінити роль' };
const say = (e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Сервер не відповідає'); };
const rpc = <T>(fn: string, args: object = {}): Promise<T> => call<T>(fn, args).catch(say);

/** The admin has a separate cookie, so signing in here never replaces the player in the next tab. */
export const api = {
  signedIn: () => post<{ admin: boolean }>('admin/me').then((r) => r.admin, () => false),
  signInPin: (pin: string) => post('admin/pin', { pin }).catch(say),
  signIn: (password: string) => post('admin/login', { password }).catch(say),
  signOut: () => post('admin/logout').catch(say),
  overview: () => rpc<Overview>('admin_overview'), users: (search: string, page: number) => rpc<User[]>('admin_users', { search, page }), block: (id: string, off: boolean) => rpc('admin_block', { id, off }),
  removeUsers: (target: string | null) => rpc<number>('admin_remove_users', { target }),
  plan: () => rpc<PlanConfig>('admin_plan_get'), setPlan: (config: PlanConfig) => rpc<PlanConfig>('admin_plan_set', { config }),
  interior: () => rpc<InteriorConfig>('admin_interior_get'),
  setInterior: (config: InteriorConfig) => rpc<InteriorConfig>('admin_interior_set', { config }),
  theme: () => fetch('/api/theme').then((r) => r.json() as Promise<{ christmas: boolean }>),
  setTheme: (christmas: boolean) => rpc<{ christmas: boolean }>('admin_theme_set', { christmas }),
  setCodes: (current: string, password: string, pin: string) => post('admin/codes', { current, password, pin }).catch(say),
  stats: () => rpc<Stats>('admin_stats'), activity: () => rpc<Activity>('admin_activity'), people: (search: string, kind: PeopleKind, page: number) => rpc<People>('admin_people', { search, kind, page }),
  setRole: (id: string, admin: boolean) => rpc('admin_set_role', { id, admin }),
  plans: () => rpc<Plans>('admin_plans_get'), savePlan: (slot: number, name: string, config: PlanConfig) => rpc<PlanSlot>('admin_plan_save', { slot, name, config }),
  setGrowth: (growth: Growth) => rpc<Growth>('admin_growth_set', { enabled: growth.enabled, rooms: growth.rooms }),
  visits: () => rpc<Visit[]>('admin_visits'),
  bids: async () => (await rpc<Bid[]>('admin_bids')).map((b) => ({ ...b, image_url: picture(b.image) })),
  setBid: (id: string, status: BidStatus, note: string) => rpc('admin_set_bid', { id, status, note }), setSlot: (s: Slot) => rpc('admin_set_slot', { slot: s.slot, title: s.title, subtitle: s.subtitle, min_bid: s.min_bid }),
};
