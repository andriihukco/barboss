import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import type { Profile } from '../net/store';
import { Pharmacy } from './Pharmacy';

const profile: Profile = { ...EMPTY_PROFILE_DETAILS, wallet: 480, cigarettes: 0, snack: 0, coffee: 0, pet_food: 0, bag: { charcoal: 1 }, appearance: DEFAULT_APPEARANCE, nick: 'Оксана', aura: 3, owned: [] };
const meta = { title: 'Гроші/Аптека', component: Pharmacy, args: { profile, health: 55, busy: false, onBuy: () => Promise.resolve(true), onClose: () => undefined } } satisfies Meta<typeof Pharmacy>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { busy: true } };
/** Not enough money for most of the shelf, and the health is critical. */
export const Error: Story = { args: { profile: { ...profile, wallet: 20 }, health: 12 } };
