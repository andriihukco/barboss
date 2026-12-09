import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import type { Profile } from '../net/store';
import { Upgrades } from './Upgrades';

const profile: Profile = { ...EMPTY_PROFILE_DETAILS, wallet: 480, cigarettes: 0, snack: 0, coffee: 0, pet_food: 0, bag: { heater: 1, lighter: 1, 'lighter-petrol': 1 }, gear: { heater: 1, lighter: 3 }, appearance: DEFAULT_APPEARANCE, nick: 'Оксана', aura: 3, owned: [], welcomed: true, adult: true, age: null, city: '', trait: '' };
const meta = { title: 'Гроші/Покращення', component: Upgrades, args: { profile, busy: false, onUpgrade: () => undefined }, decorators: [(Story) => <div className="vend"><Story /></div>] } satisfies Meta<typeof Upgrades>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { busy: true } };
/** Nothing bought yet and no money: every button says why. */
export const Error: Story = { args: { profile: { ...profile, wallet: 10, bag: {}, gear: {} } } };
