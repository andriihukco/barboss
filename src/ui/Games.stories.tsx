import { inBar } from '../../.storybook/gameLink';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Arcade } from './Games';

/** Answers the component's requests without a server. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };
const top = answer(() => Promise.resolve(Response.json([{ nick: 'Оксана', best: 12, me: false, place: 1 }, { nick: 'Тарас', best: 9, me: true, place: 2 }])));

const meta = { title: 'Ігри/Автомати', component: Arcade, decorators: [inBar], beforeEach: top, args: { kind: 'pinball', onPrize: () => undefined, onClose: () => undefined } } satisfies Meta<typeof Arcade>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Catch: Story = { args: { kind: 'catch' } };
export const Snake: Story = { args: { kind: 'snake' } };
export const Loading: Story = { beforeEach: answer(() => new Promise(() => undefined)) };
export const Error: Story = { beforeEach: answer(() => Promise.resolve(Response.json({ error: 'offline' }, { status: 500 }))) };
