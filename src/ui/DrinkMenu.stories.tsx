import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import type { Profile } from '../net/store';
import { DrinkMenu } from './Modals';

// DrinkMenu lives in Modals.tsx; these stories show the bar's menu: sections as chips, secret cocktails from Задзеркалля under «Коктейлі».
const no = () => undefined;
const profile: Profile = { ...EMPTY_PROFILE_DETAILS, welcomed: true, adult: true, wallet: 180, cigarettes: 0, snack: 0, coffee: 0, pet_food: 0, bag: { 'secret-zoriana-nich': 1 }, stars: 3, finds: { 'star-cherry': 2, 'silver-mint': 1, 'night-lime': 1 }, appearance: DEFAULT_APPEARANCE, nick: 'Оксана', aura: 3, owned: [] };
const meta = { title: 'Бар/Меню бару', component: DrinkMenu, decorators: [(S) => <div style={{ position: 'relative', height: 760 }}><S /></div>], args: { profile, busy: false, title: 'Меню бару', guests: 2, onBuy: no, onRound: no, onBrew: no, onClose: no } } satisfies Meta<typeof DrinkMenu>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Two ingredients found: their secret cocktails show; one has enough stars, one does not. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** A purchase is on its way: every button waits. */
export const Loading: Story = { args: { busy: true } };
/** No money and no stars: every button is off, and each secret says what is missing. */
export const Error: Story = { args: { profile: { ...profile, wallet: 20, stars: 0 } } };
/** Nothing found yet: the secret section stays hidden. */
export const Empty: Story = { args: { profile: { ...profile, finds: {}, bag: {} } } };
/** Another section: the row says what the glass does. */
export const Coffee: Story = { play: ({ canvasElement }) => { [...canvasElement.querySelectorAll('button')].find((b) => b.textContent === 'Кава й чай')?.click(); } };
