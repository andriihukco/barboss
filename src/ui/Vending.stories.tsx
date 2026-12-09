import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import type { Profile } from '../net/store';
import { Vending } from './Vending';

const profile: Profile = { ...EMPTY_PROFILE_DETAILS, wallet: 480, cigarettes: 0, snack: 0, coffee: 0, pet_food: 0, bag: {}, appearance: DEFAULT_APPEARANCE, nick: 'Оксана', aura: 3, owned: [] };
const meta = { title: 'Гроші/Автомат', component: Vending, args: { profile, busy: false, onBuy: () => Promise.resolve(true), onUpgrade: () => undefined, onClose: () => undefined } } satisfies Meta<typeof Vending>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { busy: true } };
/** The second shelf. */
export const Upgrading: Story = { args: { start: 'upgrades', profile: { ...profile, bag: { vape: 1 }, gear: { vape: 2 } } } };
/** Not enough money for most of the shelf. */
export const Error: Story = { args: { profile: { ...profile, wallet: 30 } } };
