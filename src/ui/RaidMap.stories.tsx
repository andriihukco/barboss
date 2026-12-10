import type { Meta, StoryObj } from '@storybook/react-vite';
import { MateBars, RaidMap, type Mate } from './RaidMap';

const mates: Mate[] = [['b', 'Марта', 80, 6, -6], ['c', 'Орест', 20, -12, 18]];
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 300, height: 220, background: '#6d7480', padding: 12 }}>{children}</div>;
const meta = { title: 'Задзеркалля/Карта', component: RaidMap, decorators: [(S) => <Frame><S /></Frame>], args: { seed: 12345, x: 18, z: 12, left: 540_000, mates } } satisfies Meta<typeof RaidMap>;
export default meta;
type Story = StoryObj<typeof meta>;

/** You (red arrow), your team (blue dots), the exit (green square), the arena's rooms and walls. */
export const Default: Story = {};
// no Hover: the map only shows; it takes no input
// no Active: the map only shows; it takes no input
/** The raid has not said which arena it is yet. */
export const Loading: Story = { args: { seed: null } };
/** Late in the raid and outside the safe circle: the frame turns cherry and the label says so. The shaded part is the storm. */
export const Error: Story = { args: { left: 60_000, x: 24, z: -24 } };
/** Alone: no blue dots. */
export const Empty: Story = { args: { mates: [] } };

export const Team: StoryObj<typeof MateBars> = { render: () => <Frame><MateBars mates={mates} /></Frame> };
export const TeamEmpty: StoryObj<typeof MateBars> = { render: () => <Frame><MateBars mates={[]} /><p>(порожньо)</p></Frame> };
