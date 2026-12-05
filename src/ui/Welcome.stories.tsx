import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { Welcome } from './Welcome';

const meta = { title: 'Вхід/Бармен вітає', component: Welcome, args: { look: { ...DEFAULT_APPEARANCE, name: 'ВеселаВишня' }, passport: { age: 27, city: 'Львів', trait: 'soul' }, details: { hobbies: ['music'] }, onDrink: () => undefined, onSave: () => undefined, onDone: () => undefined }, decorators: [(S) => <div className="relative min-h-[620px] overflow-hidden rounded-3xl bg-[#274644]"><S /></div>] } satisfies Meta<typeof Welcome>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { beat: 'id' }, parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { beat: 'drink', drinking: true } };
// no Error: the scene has no input that can fail; saving the hero (e-mail) is the Account window
export const SaveHero: Story = { args: { beat: 'save' } };
