import type { Meta, StoryObj } from '@storybook/react-vite';
import { TvLayer } from './TvLayer';
import type { TvSnap } from './tvPlayer';

const base: TvSnap = { status: 'on', live: true, playing: true, muted: false, volume: 0.7, time: 0, length: 0, index: 0, count: 3, glitch: false };
const meta = { title: 'Кімнати/Екран телевізора', component: TvLayer, args: { still: true, snap: base }, decorators: [(Story) => <div style={{ width: 420 }}><Story /></div>] } satisfies Meta<typeof TvLayer>;
export default meta;
type Story = StoryObj<typeof meta>;

// The picture itself is YouTube's and is not drawn in the workshop: this shows the tape's wear and the words over a black glass.
export const Default: Story = {};
// no Hover: the picture layer never takes a click
// no Active: the picture layer never takes a click
export const Loading: Story = { args: { snap: { ...base, status: 'loading' } } };
export const Error: Story = { args: { snap: { ...base, status: 'error' } } };
export const Empty: Story = { args: { snap: { ...base, status: 'empty' } } };
export const Glitch: Story = { args: { snap: { ...base, glitch: true } } };
