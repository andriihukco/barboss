import type { Meta, StoryObj } from '@storybook/react-vite';
import { Invite } from './Invite';

/** Answers the component's only request without a server. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };
const ok = answer(() => Promise.resolve(Response.json({ code: 'a1b2c3d4', joined: 3 })));

const meta = { title: 'Друзі/Запрошення', component: Invite, args: { nick: 'Оксана', onClose: () => undefined, say: () => undefined }, beforeEach: ok } satisfies Meta<typeof Invite>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { beforeEach: answer(() => new Promise(() => undefined)) };
export const Error: Story = { beforeEach: answer(() => Promise.resolve(Response.json({ error: 'offline' }, { status: 500 }))) };
