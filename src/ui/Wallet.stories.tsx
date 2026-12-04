import type { Meta, StoryObj } from '@storybook/react-vite';
import { Wallet } from './Wallet';

/** Answers the component's only request without a server. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };
const tx = (id: number, kind: string, note: string, amount: number, balance: number) => ({ id, kind, note, amount, balance, created_at: '2026-12-04T11:00:00Z' });
const ok = answer(() => Promise.resolve(Response.json({ income: 40, spent: 45, wins: 0, losses: 0, items: [tx(3, 'claim_reward', 'dishes', 40, 495), tx(2, 'buy_item', 'snack', -45, 455), tx(1, 'opening', '', 500, 500)] })));

const meta = { title: 'Гроші/Гаманець', component: Wallet, args: { wallet: 495, nick: 'Оксана', onClose: () => undefined }, beforeEach: ok } satisfies Meta<typeof Wallet>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { beforeEach: answer(() => new Promise(() => undefined)) };
export const Error: Story = { beforeEach: answer(() => Promise.resolve(Response.json({ error: 'offline' }, { status: 500 }))) };
