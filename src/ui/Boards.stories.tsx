import type { Meta, StoryObj } from '@storybook/react-vite';
import { Four, TicTacToe } from './Boards';
import './games.css';

const X = 'X' as const, O = 'O' as const;
const meta = { title: 'Ігри/Дошки', component: TicTacToe, args: { cells: [X, null, O, null, X, null, null, O, null], mine: true, onMove: () => undefined }, decorators: [(S) => <section className="game"><div className="game-body"><div className="game-table"><S /></div></div></section>] } satisfies Meta<typeof TicTacToe>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const RivalMoves: Story = { args: { mine: false } };
export const FourInARow: Story = { render: () => <Four discs={Array.from({ length: 42 }, (_, i) => (i > 37 ? 1 : i === 35 || i === 36 ? 2 : 0))} mine onMove={() => undefined} /> };
// no Loading: the match screen shows waiting; a board appears only with its game
// no Error: a lost connection ends the match and is shown by the match screen
