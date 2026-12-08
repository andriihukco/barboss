import type { Meta, StoryObj } from '@storybook/react-vite';
import { TelegramRow } from './TelegramLink';

// The row without the network: `TelegramLink` drives it with the t.me link and the server's answers.
const meta = { title: 'Вхід/Telegram', component: TelegramRow, args: { phase: 'idle', href: 'https://t.me/barboss_id_bot?start=demo', username: null, share: false, onOpen: () => undefined, onCancel: () => undefined, onUnlink: () => undefined, onShare: () => undefined } } satisfies Meta<typeof TelegramRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
/** The link is still being made: the button waits. */
export const Loading: Story = { args: { href: null } };
export const Error: Story = { args: { error: 'Цей Telegram уже прив’язаний до іншого героя. Спершу відв’яжи його там.' } };
/** After the tap: the player confirms in the Telegram app. */
export const Waiting: Story = { args: { phase: 'waiting' } };
export const Linked: Story = { args: { phase: 'linked', username: 'barboss_guest', share: true } };
/** A Telegram account without a username is linked all the same. */
export const LinkedNoUsername: Story = { args: { phase: 'linked' } };
/** The only way back to a created hero: unlinking is locked. */
export const Locked: Story = { args: { phase: 'linked', username: 'barboss_guest', lock: 'Це єдиний спосіб повернути героя. Щоб відв’язати Telegram, спершу підключи пошту.' } };
export const Unlinking: Story = { args: { phase: 'linked', username: 'barboss_guest', busy: true } };
export const NotSetUp: Story = { args: { phase: 'off' } };
