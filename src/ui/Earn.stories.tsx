import type { Meta, StoryObj } from '@storybook/react-vite';
import { EarnList } from './Earn';

const meta = { title: 'Вхід/Як заробити', component: EarnList, args: {} } satisfies Meta<typeof EarnList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
// no Hover: a list of facts, nothing on it reacts to the pointer
// no Active: a list of facts, nothing on it can be pressed
// no Loading: the sums are in the code, not fetched
// no Error: the sums are in the code, so the list cannot fail
