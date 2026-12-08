import type { Meta, StoryObj } from '@storybook/react-vite';
import { Telly } from './Telly';

const on = () => Promise.resolve({ enabled: true, links: ['https://youtu.be/dQw4w9WgXcQ'] });
const meta = { title: 'Кімнати/Телевізор', component: Telly, args: { onClose: () => undefined, load: on } } satisfies Meta<typeof Telly>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { play: ({ canvasElement }) => { canvasElement.querySelector<HTMLButtonElement>('.telly-panel button')?.focus(); } };
export const Active: Story = { play: ({ canvasElement }) => { setTimeout(() => canvasElement.querySelector<HTMLButtonElement>('[aria-pressed]')?.click(), 300); } };
export const Loading: Story = { args: { load: () => new Promise<never>(() => undefined) } };
export const Error: Story = { args: { load: () => Promise.reject(new globalThis.Error('offline')) } };
export const Empty: Story = { args: { load: () => Promise.resolve({ enabled: false, links: [] }) } };
