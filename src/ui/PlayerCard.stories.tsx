import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import type { PublicProfile } from '../net/store';
import { EMPTY_STATS } from '../game/ranks';
import { PlayerCard } from './PlayerCard';

const profile: PublicProfile = { nick: 'Оксана_7', aura: 4, city: 'Київ', trait: 'soul', appearance: { ...DEFAULT_APPEARANCE, pet: 'dog-corgi', petName: 'Рекс' }, goals: ['friends', 'karaoke'], bio: 'Живу між караоке, кавою та прогулянками Подолом.', hobbies: ['music', 'karaoke', 'cycling'], socials: [{ platform: 'instagram', url: 'https://instagram.com/barboss' }],
  stats: { ...EMPTY_STATS, since: '2026-11-01T00:00:00Z', days: 12, visits: 40, friends: 3, acts: { cocktail: 23, song_sung: 6, game_won: 11, floor_upper: 2, floor_basement: 1, dishes_washed: 4 }, glasses: 12, butts: 10, vip: true, reviewed: true } };
const noop = () => undefined;
const friend = { busy: false, error: '', onAsk: noop }, sound = { vol: 0.8, mute: false, onVol: noop, onMute: noop };
const meta = { title: 'Профіль/Картка гравця', component: PlayerCard, args: { profile, friend, sound, onClose: noop } } satisfies Meta<typeof PlayerCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { profile: null, loading: true } };
export const Error: Story = { args: { profile: null, error: 'Немає зв’язку з сервером. Спробуй ще раз.' } };
export const NoAuraNoPet: Story = { args: { profile: { ...profile, aura: 0, city: '', trait: '', appearance: DEFAULT_APPEARANCE, stats: { ...EMPTY_STATS, since: new Date().toISOString() } } } };
export const FriendSent: Story = { args: { profile: { ...profile, friend: 'out' } } };
export const FriendAsksYou: Story = { args: { profile: { ...profile, friend: 'in' } } };
export const Friends: Story = { args: { profile: { ...profile, friend: 'yes' } } };
export const FriendSending: Story = { args: { profile: { ...profile, friend: 'out' }, friend: { ...friend, busy: true } } };
export const FriendRefused: Story = { args: { friend: { ...friend, error: 'На сьогодні досить запитів. Спробуйте завтра' } } };
export const Muted: Story = { args: { sound: { ...sound, mute: true } } };
