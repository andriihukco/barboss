import type { Meta, StoryObj } from '@storybook/react-vite';
import { Cameras } from './Cameras';

// no Loading: the picture is the game's own scene, drawn on this device.
// no Error: there is nothing to request, so nothing can fail.
const meta = { title: 'Кімнати/Камери охорони', component: Cameras, args: { onView: () => undefined, onExit: () => undefined } } satisfies Meta<typeof Cameras>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { play: ({ canvasElement }) => { canvasElement.querySelector('button')?.focus(); } };
export const Active: Story = { args: { start: 1 } };
