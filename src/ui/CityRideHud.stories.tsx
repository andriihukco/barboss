import type { Meta, StoryObj } from '@storybook/react-vite';
import { CityRideHud } from './CityRideHud';
import type { RideView } from '../scene/CityRide';

const no = () => undefined;
const view: RideView = { x: 40, y: 0, z: 7, coins: 12, yaw: -0.7, speed: 12, charge: 0.7, cool: 0, dash: false, intro: false, kmh: 110, foot: false, action: null };

const meta = {
  title: 'Місто/CityRideHud',
  component: CityRideHud,
  decorators: [
    (S) => (
      <div style={{ position: 'relative', width: '100%', height: 640, background: '#6a9abf' }}>
        <S />
      </div>
    ),
  ],
  args: {
    loading: false,
    failedTiles: [],
    atBoundary: false,
    touch: false,
    ride: () => view,
    onGoal: no,
    onDash: no,
    onUse: no,
    onLift: no,
    onSkip: no,
    onExit: no,
    onRetry: no,
    onStick: no,
  },
} satisfies Meta<typeof CityRideHud>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Riding: map, speed, speed-up button, exit, attribution. Outside the game the map has no data, so it offers to try again. */
export const Default: Story = {};

/** The way in: the name of the city while its streets load, and a way to skip. */
export const Loading: Story = { args: { loading: true, ride: () => ({ ...view, intro: true }) } };

/** A tile failed to fetch: «Немає зв'язку. Повторити» chip. */
export const TileFailed: Story = { args: { failedTiles: [[14, 23]] } };

/** Rider hit the city boundary: «Межа міста» chip for 1.5 s. */
export const Boundary: Story = { args: { atBoundary: true } };

/** A boost works: a chip with its name, the seconds left and a bar that runs out. */
export const Boost: Story = { args: { boosts: [{ kind: 'turbo', left: 4_000 }], ride: () => ({ ...view, speed: 60 }) } };

/** Three bottles: the chip counts them and the dial goes up to 380. */
export const NitroTimesThree: Story = { args: { boosts: [{ kind: 'turbo', left: 12_000, level: 3 }], ride: () => ({ ...view, speed: 100 }) } };

/** On foot beside a parked car: one button says what it does. */
export const OnFoot: Story = { args: { ride: () => ({ ...view, speed: 1.4, kmh: 14, foot: true, action: 'Сісти в авто' }) } };

/** Flying: two buttons for the height. */
export const Flying: Story = { args: { boosts: [{ kind: 'fly', left: 7_000 }], ride: () => ({ ...view, y: 34 }) } };

/** All four at once, on a phone's width. */
export const AllBoosts: Story = { args: { boosts: [{ kind: 'turbo', left: 4_000 }, { kind: 'fly', left: 7_000 }, { kind: 'giant', left: 2_000 }, { kind: 'ghost', left: 900 }] } };

/** Touch device: the joystick is visible in the bottom-left corner. */
export const TouchStick: Story = { args: { touch: true } };

// no Hover: the buttons only get lighter under the mouse; see CityNav and CityDash.
// no Active: the speed-up's pressed state is in CityDash.
// no Error: tile-failed and load-timeout cover all failure modes.
// no Empty: attribution and exit button are always present; there is no empty layout.
