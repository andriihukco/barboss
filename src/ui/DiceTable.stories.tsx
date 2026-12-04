import type { Meta, StoryObj } from '@storybook/react-vite';
import { DiceTable } from './DiceTable';
import './games.css';

const meta = { title: 'Ігри/Кості', component: DiceTable, args: { roll: null, onRest: () => undefined }, decorators: [(S) => <section className="game"><div className="game-body"><div className="game-table"><S /></div></div></section>] } satisfies Meta<typeof DiceTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Active: Story = { args: { roll: { mine: 9, house: 5 } } };
// no Hover: the tray is only looked at, the chips below it are the buttons
// no Loading: the dice lie still until the server has rolled
// no Error: a refused stake is shown by the game's own message
