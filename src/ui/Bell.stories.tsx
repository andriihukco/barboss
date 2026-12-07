import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bell } from './Bell';

const meta = { title: 'Зала/Дзвоник', component: Bell, args: { counter: 'empty', onRing: () => undefined }, decorators: [(S) => <div style={{ position: 'relative', height: 220 }}><S /></div>] } satisfies Meta<typeof Bell>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The bell has rung: Пилип is walking back to the counter. */
export const Loading: Story = { args: { counter: 'coming' } };
/** He is on the bus: the bell would not bring him faster, so the line says when he will be back. */
export const Bus: Story = { args: { counter: 'bus' } };
// no Error: the bell is local to this browser and cannot fail.
