import type { Meta, StoryObj } from '@storybook/react-vite';
import { botMove, RULES } from '../game/board';
import { settingsOf, type BoardGame } from '../game/games';
import { BoardPlay } from './BoardPlay';

const seeded = (seed = 9) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** A position a few moves into a game. */
const after = (game: BoardGame, moves: number) => {
  const r = seeded(), rules = RULES[game];
  let s = rules.start(settingsOf(game, {}), r, 0);
  if (s.setup && moves) s = rules.timeout!(s);
  for (let i = 0; i < moves; i++) { const m = botMove(game, s, 0, r); if (m) s = rules.play(s, s.turn, m, r) ?? s; }
  return rules.view?.(s, 0) ?? s;
};

const meta = {
  title: 'Ігри/Настільні ігри', component: BoardPlay,
  args: { game: 'chess', state: after('chess', 6), side: 0, mine: true, onMove: () => undefined },
  decorators: [(Story) => <div style={{ width: 'min(100vw - 16px, 520px)', height: 520, display: 'flex', background: '#23150f', color: '#f7efe0', padding: 8 }}><Story /></div>],
} satisfies Meta<typeof BoardPlay>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The other side's turn: nothing can be pressed. */
export const Loading: Story = { args: { mine: false } };
// no Error: a refused move leaves the board as it is; a lost connection is shown by the match screen
export const Checkers: Story = { args: { game: 'checkers', state: after('checkers', 4) } };
export const Reversi: Story = { args: { game: 'reversi', state: after('reversi', 8) } };
export const Gomoku: Story = { args: { game: 'gomoku', state: after('gomoku', 10) } };
export const Hex: Story = { args: { game: 'hex', state: after('hex', 12) } };
export const Kalah: Story = { args: { game: 'kalah', state: after('kalah', 4) } };
export const SeaSetup: Story = { args: { game: 'sea', state: after('sea', 0) } };
export const SeaBattle: Story = { args: { game: 'sea', state: after('sea', 40) } };
