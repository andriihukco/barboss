import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import type { Profile } from '../net/store';
import { Editor } from './Editor';

const profile: Profile = { ...EMPTY_PROFILE_DETAILS, wallet: 250, cigarettes: 0, snack: 1, coffee: 1, pet_food: 0, bag: {}, appearance: DEFAULT_APPEARANCE, nick: DEFAULT_APPEARANCE.name, aura: 2, owned: [] };
const meta = {
  title: 'Герой/Редактор',
  component: Editor,
  args: { look: DEFAULT_APPEARANCE, profile, details: EMPTY_PROFILE_DETAILS, passport: { age: null, city: '', trait: '' }, onPassport: () => undefined, onDetailsChange: () => undefined, busy: false, onBuy: () => undefined, onChange: () => undefined, onDone: () => undefined, onBack: () => undefined },
} satisfies Meta<typeof Editor>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { busy: true } };
export const Error: Story = { args: { look: { ...DEFAULT_APPEARANCE, name: 'ні' } } };
