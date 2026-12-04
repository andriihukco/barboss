import type { Meta, StoryObj } from '@storybook/react-vite';
import { Atm } from './Atm';

const meta = { title: 'Гроші/Банкомат', component: Atm, args: { wallet: 480, nick: 'Оксана', test: true, start: 'home', onPay: () => Promise.resolve(true), onClose: () => undefined } } satisfies Meta<typeof Atm>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { start: 'amount' }, parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { start: 'working' } };
export const Error: Story = { args: { start: 'failed' } };
