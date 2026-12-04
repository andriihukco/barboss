import type { Meta, StoryObj } from '@storybook/react-vite';
import { rack } from '../game/pool';
import { Pool } from './Pool';
import './games.css';

const meta = { title: 'Ігри/Більярд', component: Pool, args: { state: rack(), mine: true, onShot: () => undefined }, decorators: [(S) => <section className="game"><div className="game-body"><S /></div></section>] } satisfies Meta<typeof Pool>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Active: Story = { args: { film: { n: 1, shot: { dx: 1, dy: 0.02, power: 1 }, before: rack() } } };
export const RivalMoves: Story = { args: { mine: false } };
// no Hover: aiming starts with a press, the cloth does not react to a passing pointer
// no Loading: the table comes together with the first move
// no Error: a lost connection ends the match and is shown by the match screen
