import type { Meta, StoryObj } from '@storybook/react-vite';
import { Dishwash } from './Dishwash';
import './games.css';

const meta = { title: 'Ігри/Мийка', component: Dishwash, args: { onDone: () => undefined, onClose: () => undefined }, parameters: { scene: false } } satisfies Meta<typeof Dishwash>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Dirty glass, soap pump, sponge and a running tap: all in 3D. */
export const Default: Story = {};
/** The browser cannot run WebGL. */
export const Error: Story = { args: { fail: true } };
// no Hover: the sponge follows the pointer and the pump is a part of the 3D picture
// no Active: pressing is the scrub itself, shown on the glass
// no Loading: the scene is built in a few frames and has nothing to wait for
