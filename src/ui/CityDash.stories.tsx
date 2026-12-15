import type { Meta, StoryObj } from '@storybook/react-vite';
import type { RideView } from '../scene/CityRide';
import { ActionButton, DashButton, Speedometer } from './CityDash';

const base: RideView = { x: 0, y: 0, z: 0, coins: 12, yaw: 0, speed: 0, charge: 1, cool: 0, dash: false, intro: false, kmh: 110, foot: false, action: null };
function Show({ kmh = 0, hint, ...v }: Partial<Omit<RideView, 'speed'>> & { hint?: string }) {
  const view = { ...base, ...v, kmh: 110, speed: kmh / 3.6 };
  return <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', padding: 24, background: '#6a9abf' }}><Speedometer ride={() => view} /><DashButton ride={() => view} onHold={() => undefined} hint={hint} />{view.action && <ActionButton text={view.action} hint={hint && 'E'} onPress={() => undefined} />}</div>;
}
const meta = { title: 'Місто/CityDash', component: Show } satisfies Meta<typeof Show>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Standing still, the speed-up is full. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** The button works: the ring runs out and the speed turns amber. */
export const Active: Story = { args: { kmh: 150, charge: 0.45, dash: true } };
/** Nitro: the speed turns blue. */
export const Nitro: Story = { args: { kmh: 214 } };
/** Emptied: grey, with the seconds until it works again. */
export const CoolingDown: Story = { args: { kmh: 90, charge: 0.4, cool: 4.6 } };
/** On a computer the key is named. */
export const Keyboard: Story = { args: { hint: 'Shift' } };
/** Something to get onto stands beside the player; on a computer the key is named. */
export const GetOn: Story = { args: { foot: true, action: 'Поїхати на мотоциклі', hint: 'Shift' } };
// no Loading: both show what the ride already knows.
// no Error: nothing here is asked from the server.
