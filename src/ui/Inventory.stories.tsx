import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import { Inventory } from './Inventory';

const profile = { ...EMPTY_PROFILE_DETAILS, wallet: 640, cigarettes: 2, snack: 1, coffee: 0, pet_food: 3, bag: { 'red-bull': 2, kvas: 1, charcoal: 1, 'sausage-roll': 3 }, appearance: DEFAULT_APPEARANCE, nick: 'Оксана', aura: 3, owned: ['hat'] };
const meta = { title: 'Гравець/Інвентар', component: Inventory, args: { profile, busy: false, onUse: () => undefined, onPhone: () => undefined, onClose: () => undefined } } satisfies Meta<typeof Inventory>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Empty: Story = { args: { profile: { ...profile, cigarettes: 0, snack: 0, pet_food: 0, bag: {}, owned: [] } } };
export const Loading: Story = { args: { busy: true } };
// no Error: the pockets only show what the server already confirmed; a failed use is reported by the toast in App.
