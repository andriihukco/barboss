import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';
import { Karaoke } from './Karaoke';

const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (/itunes\.apple\.com|lrclib\.net/.test(String(url)) ? reply() : real(url, init)); return () => { window.fetch = real; }; };

const meta = {
  title: 'Караоке/Екран',
  component: Karaoke,
  parameters: { layout: 'fullscreen' },
  args: { stage: () => null, onWin: () => undefined, onClose: () => undefined, onHear: () => undefined, onShare: () => undefined, voice: { on: false, toggle: () => undefined } },
  beforeEach: answer(() => Promise.reject(new TypeError('offline'))),
} satisfies Meta<typeof Karaoke>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** A song is chosen and the lookup never answers. */
export const Loading: Story = { beforeEach: answer(() => new Promise(() => undefined)), play: async ({ canvasElement }) => { await userEvent.click(await within(canvasElement).findByRole('button', { name: /Грати/ })); } };
/** The rhythm disc: no network needed. */
export const Error: Story = { play: async ({ canvasElement }) => { await userEvent.click(await within(canvasElement).findByRole('tab', { name: /Ритм/ })); } };
