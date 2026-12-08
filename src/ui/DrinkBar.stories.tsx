import type { Meta, StoryObj } from '@storybook/react-vite';
import { DrinkBar } from './DrinkBar';

const full = { name: 'Негроні', left: 0.6, busy: false, table: false };
const meta = { title: 'Зала/Склянка', component: DrinkBar, args: { glass: full, onSip: () => undefined, onPut: () => undefined }, decorators: [(S) => <div style={{ position: 'fixed', inset: 0, background: '#3b4a6b' }}><S /></div>] } satisfies Meta<typeof DrinkBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** Mid-sip: the buttons wait until the glass is down again. */
export const Loading: Story = { args: { glass: { ...full, busy: true } } };
/** Empty, away from the dish table: putting it down here costs aura, and the line says where to take it. */
export const Error: Story = { args: { glass: { ...full, left: 0 } } };
/** Empty, at the dish table: putting it down is the main action. */
export const Empty: Story = { args: { glass: { ...full, left: 0, table: true } } };
