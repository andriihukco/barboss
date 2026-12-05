import type { Meta, StoryObj } from '@storybook/react-vite';
import { Account } from './Account';

/** Answers the component's requests without a server. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };
const fresh = answer(() => Promise.resolve(Response.json({ email: null })));

const meta = { title: 'Профіль/Зберегти героя', component: Account, args: { onClose: () => undefined, say: () => undefined }, beforeEach: fresh } satisfies Meta<typeof Account>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { beforeEach: answer(() => new Promise(() => undefined)) };
export const Error: Story = { beforeEach: answer(() => Promise.resolve(Response.json({ error: 'offline' }, { status: 500 }))) };
export const Saved: Story = { beforeEach: answer(() => Promise.resolve(Response.json({ email: 'oksana@example.com' }))) };
