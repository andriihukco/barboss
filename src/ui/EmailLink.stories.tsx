import type { Meta, StoryObj } from '@storybook/react-vite';
import { EmailLink } from './TelegramLink';

/** Answers the row's requests without a server. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };

const meta = { title: 'Вхід/Пошта', component: EmailLink, args: { email: null, onChange: () => undefined } } satisfies Meta<typeof EmailLink>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { start: 'mail', address: 'guest@example.com' }, parameters: { pseudo: { active: true, focus: true } } };
/** The code was sent: six boxes for it. */
export const Loading: Story = { args: { start: 'code', address: 'guest@example.com' }, beforeEach: answer(() => new Promise(() => undefined)) };
export const Error: Story = { args: { start: 'mail', address: 'guest@' }, beforeEach: answer(() => Promise.resolve(Response.json({ error: 'bad_email' }, { status: 400 }))) };
export const Linked: Story = { args: { email: 'guest@example.com' } };
export const Locked: Story = { args: { email: 'guest@example.com', lock: 'Це єдиний спосіб повернути героя. Щоб відв’язати пошту, спершу підключи Telegram.' } };
/** The address already belongs to another hero. */
export const Replace: Story = { args: { start: 'replace', address: 'guest@example.com' } };
