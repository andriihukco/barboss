import type { Meta, StoryObj } from '@storybook/react-vite';
import { TelegramLink } from './TelegramLink';

const meta = { title: 'Вхід/Telegram', component: TelegramLink, args: { bot: { bot: 'barboss_id_bot', id: '1' }, username: null, share: false, onAuth: () => undefined, onUnlink: () => undefined, onShare: () => undefined } } satisfies Meta<typeof TelegramLink>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { args: { username: 'barboss_guest', share: true }, parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { username: 'barboss_guest' }, parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { username: 'barboss_guest', busy: true } };
export const Error: Story = { args: { error: 'Цей Telegram уже прив’язаний до іншого героя.' } };
export const NotSetUp: Story = { args: { bot: null } };
