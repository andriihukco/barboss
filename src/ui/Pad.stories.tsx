import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pad } from './Pad';

const run = () => undefined;
const meta = { title: 'Місто/Кнопки руки', component: Pad,
  args: { label: 'Цигарка', main: { label: 'Затягнутися', icon: 'smoke', run }, acts: [{ label: 'Струсити', icon: 'ash', run }, { label: 'Кинути', icon: 'toss', run }] },
  decorators: [(S) => <div style={{ position: 'fixed', inset: 0, background: '#3b4a6b' }}><S /></div>] } satisfies Meta<typeof Pad>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The hand is moving: every button waits, the main one breathes. */
export const Loading: Story = { args: { busy: true } };
/** Nothing to shake off: the button stays, greyed and captioned, so the layout does not jump. */
export const Error: Story = { args: { acts: [{ label: 'Струсити', icon: 'ash', run, disabled: true }, { label: 'Кинути', icon: 'toss', run }] } };
/** One action only: the main button alone. */
export const Single: Story = { args: { main: { label: 'Не кидати', icon: 'toss', off: true, run }, acts: [] } };
