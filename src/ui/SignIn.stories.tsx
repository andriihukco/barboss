import type { Meta, StoryObj } from '@storybook/react-vite';
import { SignIn } from './SignIn';

const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };
const meta = { title: 'Вхід/Увійти поштою', component: SignIn, args: { onClose: () => undefined }, beforeEach: answer(() => Promise.resolve(Response.json({ ok: true }))) } satisfies Meta<typeof SignIn>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
// no Loading: the sending state needs a typed address first; the button text and disabled state are in the component
export const Error: Story = { beforeEach: answer(() => Promise.resolve(Response.json({ error: 'bad_email' }, { status: 400 }))) };
export const LosesGuestHero: Story = { args: { lose: true } };
