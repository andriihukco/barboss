import type { Meta, StoryObj } from '@storybook/react-vite';
import { Title } from './Onboarding';

const meta = { title: 'Вхід/Знайомство', component: Title, args: { onStart: () => undefined } } satisfies Meta<typeof Title>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
// no Loading: the static first-paint loader is in index.html, before this React screen mounts
// no Error: the poster only starts the maker; names are checked in the Onboard stories
