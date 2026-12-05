import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import type { PublicProfile } from '../net/store';
import { PlayerCard } from './PlayerCard';

const profile: PublicProfile = { nick: 'Оксана_7', aura: 4, appearance: DEFAULT_APPEARANCE, bio: 'Живу між караоке, кавою та прогулянками Подолом.', hobbies: ['music', 'karaoke', 'cycling'], socials: [{ platform: 'instagram', url: 'https://instagram.com/barboss' }] };
const meta = { title: 'Профіль/Картка гравця', component: PlayerCard, args: { profile, onClose: () => undefined } } satisfies Meta<typeof PlayerCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { profile: null, loading: true } };
export const Error: Story = { args: { profile: null, error: 'Немає зв’язку з сервером. Спробуй ще раз.' } };
