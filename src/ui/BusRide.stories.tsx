import type { Meta, StoryObj } from '@storybook/react-vite';
import { BusRide } from './BusRide';

/** A fixed clock: the bus leaves at T and arrives 25 s later. */
const T = Date.UTC(2026, 11, 7, 18, 0, 20);
const meta = { title: 'Місто/Автобус', component: BusRide, args: { from: 'біля бару', to: 'біля парку', depart: T, arrive: T + 25000, now: T - 8000, onLeave: () => undefined } } satisfies Meta<typeof BusRide>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Just got on: the doors are open, the player can still step off. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** On the way: no button, the bus goes by the timetable. */
export const Riding: Story = { args: { now: T + 11000 } };
export const Arriving: Story = { args: { now: T + 24000, from: 'біля парку', to: 'біля бару' } };
/** The doors are shutting: too late to step off. */
export const Closing: Story = { args: { now: T - 900 } };
// no Loading: the timetable is a function of the clock, there is nothing to wait for
// no Error: a ride cannot fail; the bus always arrives at its time
