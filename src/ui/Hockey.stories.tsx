import type { Meta, StoryObj } from '@storybook/react-vite';
import { Hockey } from './Hockey';
import './games.css';

const meta = { title: 'Ігри/Аерохокей', component: Hockey, decorators: [(S) => <section className="game"><div className="game-body"><div className="game-table"><S /></div></div></section>] } satisfies Meta<typeof Hockey>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const FarSide: Story = { args: { side: 1, server: () => [50, 90, 0, 0, 50, 170, 40, 30, 2, 1, 1, -1] } };
// no Hover: the table is moved by the pointer itself and has no buttons
// no Active: the hand under the finger is the same picture
// no Loading: without a server state the table is for practice
// no Error: a lost connection ends the match and is shown by the match screen
