import type { Meta, StoryObj } from '@storybook/react-vite';
import { EmailLink } from './TelegramLink';

const meta = { title: 'Вхід/Пошта', component: EmailLink, args: { email: null, onLink: () => undefined } } satisfies Meta<typeof EmailLink>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { email: 'guest@example.com' }, parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { busy: true } };
// no Error: the code is checked in the account window this button opens, which shows its own errors
