import type { Meta, StoryObj } from '@storybook/react-vite';
import { MicGate } from './MicGate';

const meta = { title: 'Вхід/Мікрофон', component: MicGate, args: { problem: null, onTry: () => undefined, onClose: () => undefined } } satisfies Meta<typeof MicGate>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { busy: true } };
export const Error: Story = { args: { problem: 'denied' } };
export const NoMicrophone: Story = { args: { problem: 'missing' } };
