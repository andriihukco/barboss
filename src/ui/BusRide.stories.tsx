import type { Meta, StoryObj } from '@storybook/react-vite';
import { BusRide } from './BusRide';

const meta = { title: 'Місто/Автобус', component: BusRide, args: { to: 'біля парку', onLeave: () => undefined } } satisfies Meta<typeof BusRide>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const ToTheBar: Story = { args: { to: 'біля бару' } };
// no Loading: the ride is a scene of a few seconds; the panel never waits for anything
// no Error: a ride cannot fail; the button always lets the player out at the stop
