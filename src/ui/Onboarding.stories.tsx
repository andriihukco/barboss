import type { Meta, StoryObj } from '@storybook/react-vite';
import { Rules } from './Onboarding';

const meta = { title: 'Вхід/Правила', component: Rules, args: { onAccept: () => undefined } } satisfies Meta<typeof Rules>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
// no Loading: the rules are plain text and the accept button only closes them
// no Error: nothing can fail while reading and agreeing
