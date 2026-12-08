import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import { Zoo } from './Zoo';

const profile = { ...EMPTY_PROFILE_DETAILS, wallet: 240, cigarettes: 0, snack: 0, coffee: 0, pet_food: 2, bag: {}, appearance: DEFAULT_APPEARANCE, nick: 'Оксана', aura: 3, owned: [] };
const meta = { title: 'Вулиця/Зоомагазин', component: Zoo, args: { profile, onBuy: () => Promise.resolve(), onClose: () => undefined } } satisfies Meta<typeof Zoo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** Not enough money for the chosen food: the button says how much is missing. */
export const Poor: Story = { args: { profile: { ...profile, wallet: 10 } } };
export const Loading: Story = { args: { start: 'working' } };
export const Error: Story = { args: { start: 'failed' } };
export const Success: Story = { args: { start: 'done' } };
// no Empty: the two foods are a fixed list in game/content.
