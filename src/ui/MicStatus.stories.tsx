import type { Meta, StoryObj } from '@storybook/react-vite';
import { MicStatus } from './MicStatus';

// Hover is the same as Default: this is a read-out, not a control.
const meta = { title: 'Гра/Перевірка мікрофона', component: MicStatus, args: { stat: { on: true, level: 0.03, inRange: 2, connected: 2, trying: 0, lost: 0 } }, decorators: [(S) => <div style={{ padding: 16, background: '#444' }}><S /></div>] } satisfies Meta<typeof MicStatus>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = {};
export const Active: Story = { args: { stat: { on: true, level: 0.08, inRange: 1, connected: 1, trying: 0, lost: 0 } } };
export const Loading: Story = { args: { stat: { on: true, level: 0, inRange: 1, connected: 0, trying: 1, lost: 0 } } };
export const Error: Story = { args: { stat: { on: true, level: 0.02, inRange: 1, connected: 0, trying: 0, lost: 1 }, listening: false } };
export const Alone: Story = { args: { stat: { on: true, level: 0.02, inRange: 0, connected: 0, trying: 0, lost: 0 } } };
