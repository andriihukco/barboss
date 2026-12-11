import type { Meta, StoryObj } from '@storybook/react-vite';
import { Telly } from './Telly';
import type { TvSnap } from './tvPlayer';

const base: TvSnap = { status: 'on', live: true, playing: true, muted: false, volume: 0.7, time: 74, length: 212, index: 1, count: 6, glitch: false };
const meta = { title: 'Кімнати/Телевізор', component: Telly, args: { onClose: () => undefined, preview: base } } satisfies Meta<typeof Telly>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { args: { preview: { ...base, live: false } }, parameters: { pseudo: { hover: true } }, play: ({ canvasElement }) => { canvasElement.querySelector<HTMLButtonElement>('.tv-key')?.focus(); } };
export const Active: Story = { args: { preview: { ...base, live: false, playing: false, muted: true } }, parameters: { pseudo: { active: true, focusVisible: true } } };
export const Loading: Story = { args: { preview: { ...base, status: 'loading', count: 0, time: 0, length: 0 } } };
export const Error: Story = { args: { preview: { ...base, status: 'error', count: 0, time: 0, length: 0 } } };
export const Empty: Story = { args: { preview: { ...base, status: 'empty', count: 0, time: 0, length: 0 } } };
