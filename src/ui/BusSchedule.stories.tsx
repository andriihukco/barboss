import type { Meta, StoryObj } from '@storybook/react-vite';
import { BusSchedule } from './BusSchedule';

/** A bus arrives at 5 s of every 40-second cycle: these clocks put the story on the road, at the stop and as it leaves. */
const CYCLE = Date.UTC(2026, 11, 7, 18, 0, 0);
const meta = { title: 'Місто/Розклад автобусів', component: BusSchedule, args: { stop: 0, now: CYCLE + 32000, onClose: () => undefined }, parameters: { layout: 'fullscreen' } } satisfies Meta<typeof BusSchedule>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Both buses on the way: the next one in 13 s. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** Buses stand at both stops with their doors open. */
export const Active: Story = { args: { now: CYCLE + 9000 } };
export const HalfWay: Story = { args: { now: CYCLE + 27000 } };
export const ParkSide: Story = { args: { stop: 1, now: CYCLE + 21000 } };
export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };
// no Loading: the timetable is a function of the clock, there is nothing to wait for
// no Error: there is no request that could fail
