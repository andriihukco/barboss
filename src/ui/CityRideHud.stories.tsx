import type { Meta, StoryObj } from '@storybook/react-vite';
import { CityRideHud } from './CityRideHud';

const no = () => undefined;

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
    onExit: no,
    onRetry: no,
    onStick: no,
  },
} satisfies Meta<typeof CityRideHud>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Riding normally: attribution chip and exit button visible. */
export const Default: Story = {};

/** Tiles are loading: «Завантажуємо місто…» chip at the top. */
export const Loading: Story = { args: { loading: true } };

/** A tile failed to fetch: «Немає зв'язку. Повторити» chip. */
export const TileFailed: Story = { args: { failedTiles: [[14, 23]] } };

/** Rider hit the city boundary: «Межа міста» chip for 1.5 s. */
export const Boundary: Story = { args: { atBoundary: true } };

/** A boost works: a chip with its name, the seconds left and a bar that runs out. */
export const Boost: Story = { args: { boosts: [{ kind: 'turbo', left: 4_000 }] } };

/** All four at once, on a phone's width. */
export const AllBoosts: Story = { args: { boosts: [{ kind: 'turbo', left: 4_000 }, { kind: 'fly', left: 7_000 }, { kind: 'giant', left: 2_000 }, { kind: 'ghost', left: 900 }] } };

/** Touch device: the joystick is visible in the bottom-left corner. */
export const TouchStick: Story = { args: { touch: true } };

// no Hover: chips and button accept keyboard focus but have no hover-only visual state beyond the cursor change.
// no Active: the exit button's pressed state is a browser default and not a custom state.
// no Error: tile-failed and load-timeout cover all failure modes.
// no Empty: attribution and exit button are always present; there is no empty layout.
