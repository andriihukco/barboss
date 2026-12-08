import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { Start } from './Start';

const noop = () => undefined;
const meta = { title: 'Вхід/Старт', component: Start, args: { badge: null, onEnter: noop, onCreate: noop, onNewGuest: noop, onSignIn: noop, onSave: noop, onLogout: noop }, parameters: { layout: 'fullscreen' } } satisfies Meta<typeof Start>;
export default meta;
type Story = StoryObj<typeof meta>;
const hero = { look: { ...DEFAULT_APPEARANCE, pet: 'dog-corgi', petName: 'Рекс' }, nick: 'Оксана', aura: 7 };
const card = { passport: { age: 27, city: 'Львів', trait: 'soul' as const }, telegram: 'oksana' };

export const Default: Story = {};
export const Hover: Story = { args: { badge: { ...hero, saved: true } }, parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { badge: { ...hero, saved: true } }, parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { badge: { ...hero, saved: true }, busy: true } };
export const Error: Story = { args: { badge: { ...hero, saved: false }, error: 'Немає зв’язку з сервером.' } };
export const GuestHero: Story = { args: { badge: { ...hero, saved: false } } };
export const ShortWindow: Story = { args: { badge: { ...hero, saved: true } }, globals: { viewport: { value: 'mobile1' } } };
export const SignedIn: Story = { args: { badge: { ...hero, ...card, saved: true } } };
export const SignedInLoading: Story = { args: { badge: { ...hero, ...card, saved: true }, busy: true } };
export const WithTelegram: Story = { args: { badge: null, telegram: { href: 'https://t.me/barboss_id_bot?start=demo', waiting: false, onOpen: () => undefined } } };
/** After the tap: the page waits for the player to confirm in the Telegram app. */
export const WaitingTelegram: Story = { args: { badge: null, telegram: { href: 'https://t.me/barboss_id_bot?start=demo', waiting: true, onOpen: () => undefined } } };
/** The hero is already in the bar on another device: the button takes control here. */
export const SignedInElsewhere: Story = { args: { badge: { ...hero, ...card, saved: true }, elsewhere: 'open' } };
/** Another device took control: this one is back at the ID card. */
export const SignedInTaken: Story = { args: { badge: { ...hero, ...card, saved: true }, elsewhere: 'taken' } };
