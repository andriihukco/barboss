import type { Meta, StoryObj } from '@storybook/react-vite';
import { Till } from './Till';

/** Answers the component's only request without a server. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };
const house = { till: 3420, dirty: 9, glasses: 24, sold: 5160, wages: 1740, washed: 88, per_glass: 10 };
const ok = (over = {}) => answer(() => Promise.resolve(Response.json({ ...house, ...over })));

const meta = { title: 'Бар/Каса', component: Till, args: { onClose: () => undefined, onWash: () => undefined }, beforeEach: ok() } satisfies Meta<typeof Till>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const NoCleanGlasses: Story = { beforeEach: ok({ dirty: 24, till: 240, per_glass: 5 }) };
export const AllClean: Story = { beforeEach: ok({ dirty: 0 }) };
export const Loading: Story = { beforeEach: answer(() => new Promise(() => undefined)) };
export const Error: Story = { beforeEach: answer(() => Promise.resolve(Response.json({ error: 'offline' }, { status: 500 }))) };
