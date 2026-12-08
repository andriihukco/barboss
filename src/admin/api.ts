import type { Bid, BidStatus, Slot } from '../game/auction';
import { ApiError, picture, post, rpc as call } from '../net/api';
import { sanitizeInteriorConfig, type InteriorConfig } from '../game/interior-style';
import type { PlanConfig } from '../game/plan-types';
import type { Growth } from '../game/growth';
import type { TvConfig } from '../game/tv';

export interface User { id: string; name: string; wallet: number; blocked: boolean; created_at: string; seen_at: string; hall: number | null }
export interface Visit { id: number; name: string; device: string; kind: string; place: string; first: boolean; created_at: string; players_on_ip: number }
export interface Person { id: string; name: string; wallet: number; blocked: boolean; is_admin: boolean; vip: boolean; source: string; registered: boolean; created_at: string; seen_at: string; visits: number; hall: number | null }
export interface People { total: number; rows: Person[] }
export type PeopleKind = 'all' | 'registered' | 'guest' | 'admin' | 'blocked' | 'vip';
/** A song of the bar's library, as the admin sees it. */
export interface Track { id: number; title: string; artist: string; year: number | null; country: string; category: string; duration: number; for_jukebox: boolean; for_karaoke: boolean; enabled: boolean; has_lyrics: boolean; synced: boolean; lyrics: string; created_at: string }
export type TrackFacts = Pick<Track, 'title' | 'artist' | 'year' | 'country' | 'category' | 'for_jukebox' | 'for_karaoke' | 'enabled'>;
/** What the music machine plays when nobody has paid. */
export interface BarPlaylist { mode: 'all' | 'list' | 'loop' | 'playlist'; songs: number[]; /** The playlist the bar follows in 'playlist' mode. */ playlist?: number | null; playing?: boolean; volume?: number }
/** A named list of library songs, shown first in the music machine and the karaoke. */
export interface SongList { id: number; name: string; songs: number[]; enabled: boolean; position: number }
export type BulkAction = 'block' | 'unblock' | 'admin' | 'member' | 'remove' | 'vip' | 'unvip';
/** Everything the admin knows about one player. */
export interface Dossier {
  profile: Record<string, unknown> & { user_id: string; nick: string | null; wallet: number; aura: number; blocked: boolean; is_admin: boolean; vip: boolean; created_at: string; seen_at: string; appearance: Record<string, unknown> | null; bio?: string; city?: string; trait?: string; age?: number | null; owned?: string[] };
  email: string | null; source: string; source_detail: string; invited_by: string | null; invited_count: number;
  visits: { count: number; first: string | null; last: string | null; days: number; devices: string[]; recent: { device: string; kind: string; place: string; first: boolean; created_at: string }[] };
  play: { sessions: number; total: number; avg: number; longest: number; last: number | null; week: number };
  money: { income: number; spent: number; recent: { kind: string; note: string; amount: number; balance: number; created_at: string }[] };
  acts: Record<string, number>;
}
export interface SourceRow { source: string; players: number; registered: number; returning: number; avg_seconds: number }
export interface Stats { players: number; registered: number; admins: number; blocked: number; new_today: number; new_week: number; active_today: number; active_week: number; returning_week: number; visits_week: number; wallets: number; income: number; income_week: number; bids_waiting: number; bids_live: number; days: { day: string; joined: number; active: number }[] }
export interface PlanSlot { slot: number; name: string; config: PlanConfig }
export interface Plans { plans: PlanSlot[]; growth: Growth; players: number }
export interface Overview { users: number; today: number; income: number; halls: { hall: number; people: number }[]; online?: { id: string; nick: string; hall: number; mic: boolean }[]; slots: Slot[] }
/** What guests did: counts all time and since midnight, by kind of act. */
export interface Activity { guests_all: number; guests_today: number; kinds: Record<string, { all: number; today: number }> }

const MESSAGES: Record<string, string> = { blocked_interior: 'План поверху не прийнято: меблі заважають проходу, або до кімнати не можна дійти', bad_plan: 'План не прийнято: щось у ньому не так', blocked_plan: 'До якогось місця чи автомата не можна дійти: звільніть прохід', not_admin: 'Увійдіть ще раз', bad_step: 'Статус уже змінився. Оновіть сторінку', bad_password: 'Неправильний пароль', bad_pin: 'Невірний код', no_admin: 'На сервері не задано ADMIN_PASSWORD', too_fast: 'Забагато спроб. Зачекайте 15 хвилин', bad_interior_settings: 'Налаштування інтер’єру некоректні', weak_password: 'Пароль має бути від 10 до 100 символів', bad_pin_format: 'Код: дві латинські літери і дві цифри, наприклад AB12', nothing_to_change: 'Нічого не змінено: введіть новий пароль або код', bad_theme: 'Не вдалося змінити тему', bad_growth: 'Налаштування зростання некоректні', no_player: 'Гравця не знайдено', bad_role: 'Не вдалося змінити роль', bad_audio: 'Це не аудіофайл. Потрібен MP3, M4A, OGG, WAV або WebM', bad_song: 'У пісні має бути назва', too_big: 'Файл завеликий: до 12 МБ', no_song: 'Пісню вже видалено', bad_playlist: 'Перевірте список: потрібні назва і хоча б одна пісня', no_playlist: 'Плейлист уже видалено', bad_wallet: 'Баланс має бути цілим числом від 0 до 10 000 000', bad_nick: 'Ім’я: від 1 до 24 символів, без службових знаків', nick_taken: 'Це ім’я вже зайняте' };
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
  interior: async () => sanitizeInteriorConfig(await rpc<unknown>('admin_interior_get')),
  setInterior: (config: InteriorConfig) => rpc<InteriorConfig>('admin_interior_set', { config }),
  tv: () => fetch('/api/admin/tv').then((r) => { if (!r.ok) throw new Error('Сервер не відповідає'); return r.json() as Promise<TvConfig>; }),
  setTv: (tv: TvConfig) => post<TvConfig>('admin/tv', tv).catch(say),
  theme: () => fetch('/api/theme').then((r) => r.json() as Promise<{ christmas: boolean }>),
  setTheme: (christmas: boolean) => rpc<{ christmas: boolean }>('admin_theme_set', { christmas }),
  setCodes: (current: string, password: string, pin: string) => post('admin/codes', { current, password, pin }).catch(say),
  stats: () => rpc<Stats>('admin_stats'), activity: () => rpc<Activity>('admin_activity'), people: (search: string, kind: PeopleKind, page: number) => rpc<People>('admin_people', { search, kind, page }),
  setRole: (id: string, admin: boolean) => rpc('admin_set_role', { id, admin }),
  plans: () => rpc<Plans>('admin_plans_get'), savePlan: (slot: number, name: string, config: PlanConfig) => rpc<PlanSlot>('admin_plan_save', { slot, name, config }),
  setGrowth: (growth: Growth) => rpc<Growth>('admin_growth_set', { enabled: growth.enabled, rooms: growth.rooms }),
  visits: () => rpc<Visit[]>('admin_visits'),
  setWallet: (id: string, wallet: number) => rpc<number>('admin_set_wallet', { id, wallet }), setVip: (id: string, vip: boolean) => rpc('admin_set_vip', { id, vip }),
  /** Any name from 1 to 24 characters, with no waiting time. */
  setNick: (id: string, nick: string) => rpc<string>('admin_set_nick', { id, nick }),
  player: (id: string) => rpc<Dossier>('admin_player', { id }), sources: () => rpc<SourceRow[]>('admin_sources'),
  bulk: (ids: string[], action: BulkAction) => rpc<number>('admin_people_bulk', { ids, action }),
  tracks: async () => { const r = await fetch('/api/admin/library'), d = await r.json().catch(() => ({})) as Track[] & { error?: string }; if (!r.ok) say(new ApiError(d.error ?? 'offline')); return d; },
  /** The file travels as it is (not as a form), with the facts in the address. */
  upload: (file: File, f: TrackFacts, duration: number) => post(`admin/library/upload?${new URLSearchParams({ title: f.title, artist: f.artist, year: String(f.year ?? ''), country: f.country, category: f.category, for_jukebox: String(f.for_jukebox), for_karaoke: String(f.for_karaoke), duration: String(Math.round(duration)) })}`, file).catch(say),
  saveTrack: (id: number, facts: TrackFacts, extra: { lyrics?: string; duration?: number } = {}) => post('admin/library/update', { id, ...facts, ...extra }).catch(say),
  barPlaylist: async () => { const r = await fetch('/api/admin/library/playlist'), d = await r.json().catch(() => ({})) as BarPlaylist & { error?: string }; if (!r.ok) say(new ApiError(d.error ?? 'offline')); return d; },
  setBarPlaylist: (p: BarPlaylist) => post<BarPlaylist>('admin/library/playlist', p).catch(say),
  removeTrack: (id: number) => post('admin/library/delete', { id }).catch(say),
  songLists: async () => { const r = await fetch('/api/admin/library/playlists'), d = await r.json().catch(() => ({})) as SongList[] & { error?: string }; if (!r.ok) say(new ApiError(d.error ?? 'offline')); return d; },
  saveSongList: (p: { id?: number; name: string; songs: number[]; enabled: boolean }) => post<{ id: number }>('admin/library/playlists/save', p).catch(say),
  removeSongList: (id: number) => post('admin/library/playlists/delete', { id }).catch(say),
  orderSongLists: (ids: number[]) => post('admin/library/playlists/order', { ids }).catch(say),
  bids: async () => (await rpc<Bid[]>('admin_bids')).map((b) => ({ ...b, image_url: picture(b.image) })),
  setBid: (id: string, status: BidStatus, note: string) => rpc('admin_set_bid', { id, status, note }), setSlot: (s: Slot) => rpc('admin_set_slot', { slot: s.slot, title: s.title, subtitle: s.subtitle, min_bid: s.min_bid }),
};
