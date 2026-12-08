import type { Meta, StoryObj } from '@storybook/react-vite';
import { Account } from './Account';

/** Answers the component's requests without a server. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };
const fresh = answer(() => Promise.resolve(Response.json({ url: 'https://t.me/barboss_id_bot?start=demo', code: 'demo', poll: 'demo' })));
const tg = { enabled: true, linked: false, username: null, share: false, onLinked: () => undefined, onUnlink: () => undefined, onShare: () => undefined };

const meta = { title: 'Профіль/Зберегти героя', component: Account, args: { onClose: () => undefined, say: () => undefined, created: true, email: null, onEmail: () => undefined, telegram: tg }, beforeEach: fresh } satisfies Meta<typeof Account>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { telegram: { ...tg, linked: true, username: 'oksana', busy: true } } };
export const Error: Story = { args: { telegram: { ...tg, error: 'Цей Telegram уже прив’язаний до іншого героя. Спершу відв’яжи його там.' } }, beforeEach: answer(() => Promise.resolve(Response.json({ error: 'offline' }, { status: 500 }))) };
export const Saved: Story = { args: { email: 'oksana@example.com' } };
const both = { ...tg, linked: true, username: 'oksana', share: true };
/** Both linked: either can be taken off. */
export const BothLinked: Story = { args: { telegram: both, email: 'oksana@example.com' } };
/** Only Telegram: it is the one way back, so it is locked. */
export const OnlyTelegram: Story = { args: { telegram: both } };
