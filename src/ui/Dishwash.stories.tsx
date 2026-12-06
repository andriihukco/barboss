import type { Meta, StoryObj } from '@storybook/react-vite';
import { Dishwash } from './Dishwash';
import './games.css';

const meta = { title: 'Ігри/Мийка', component: Dishwash, args: { onDone: () => undefined, onClose: () => undefined }, parameters: { scene: false } } satisfies Meta<typeof Dishwash>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Dirty low-poly glass, soap pump, sponge and tap, with the meters and both keys at the bottom. */
export const Default: Story = {};
/** The keys and the way out under the pointer. */
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** The keys pressed down. */
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** Before the first frame: keys locked, the note says the sink is being set up. */
export const Loading: Story = { args: { loading: true } };
/** The browser cannot run WebGL. */
export const Error: Story = { args: { fail: true } };
