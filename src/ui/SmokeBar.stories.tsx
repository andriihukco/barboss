import type { Meta, StoryObj } from '@storybook/react-vite';
import { SmokeBar } from './SmokeBar';

const lit = { left: 0.7, ash: 0.12, busy: false, carrying: false };
const meta = { title: 'Місто/Цигарка', component: SmokeBar, args: { cig: lit, onPuff: () => undefined, onTap: () => undefined, onDrop: () => undefined }, decorators: [(S) => <div style={{ position: 'relative', height: 260 }}><S /></div>] } satisfies Meta<typeof SmokeBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** Mid-drag: every button waits until the hand is down again. */
export const Busy: Story = { args: { cig: { ...lit, busy: true } } };
/** Walking to the urn: the panel only says so. */
export const Loading: Story = { args: { cig: { ...lit, carrying: true } } };
/** Burned down to the filter: the urn becomes the main action. */
export const Empty: Story = { args: { cig: { left: 0, ash: 0, busy: false, carrying: false } } };
// no Error: a drag, a tap and a throw cannot fail here; a refused butt (the urn too far) is told in the game's message line
