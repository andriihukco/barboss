import type { Meta, StoryObj } from '@storybook/react-vite';
import type { RideView } from '../scene/CityRide';
import { CoinCounter, LiftButtons } from './CityCoins';

const view: RideView = { x: 0, y: 24, z: 0, coins: 37, yaw: 0, speed: 20, charge: 1, cool: 0, dash: false, intro: false, kmh: 110, foot: false, action: null };
function Show({ count = 37, record = 120, beaten = false, small, keys }: { count?: number; record?: number; beaten?: boolean; small?: boolean; keys?: boolean }) {
  return <div style={{ display: 'flex', gap: 24, alignItems: 'center', padding: 24, background: '#6a9abf' }}><CoinCounter count={count} record={record} beaten={beaten} small={small} /><LiftButtons ride={() => view} onLift={() => undefined} keys={keys} /></div>;
}
const meta = { title: 'Місто/CityCoins', component: Show } satisfies Meta<typeof Show>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Coins of this ride with the best one, and the height of the flight. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** A button is held: white rim, a little smaller. */
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The first ride: no coins and no record yet. */
export const Empty: Story = { args: { count: 0, record: 0 } };
export const NewRecord: Story = { args: { count: 121, record: 121, beaten: true } };
/** On a narrow phone only the number stays. */
export const Phone: Story = { args: { count: 1204, small: true } };
/** On a computer the keys are named. */
export const Keyboard: Story = { args: { keys: true } };
// no Loading: both show what the ride already knows.
// no Error: nothing here is asked from the server; without storage the record lives for one ride.
