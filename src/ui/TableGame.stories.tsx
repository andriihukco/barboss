import { inBar } from '../../.storybook/gameLink';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { GamePicker, PlayerPicker, TableGame, VsComputer } from './TableGame';

const no = () => undefined;
const meta = { title: 'Ігри/Гра за столиком', component: TableGame, decorators: [inBar], args: { game: 'ttt', onComputer: no, onGuests: no, onLink: no, onClose: no } } satisfies Meta<typeof TableGame>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The link is being made: the buttons wait. */
export const Loading: Story = { args: { busy: true } };
/** Dice: the computer is the bar, played for a stake. */
export const Dice: Story = { args: { game: 'dice' } };
export const Error: Story = { args: { game: 'four', note: 'Не вдалося створити посилання. Спробуйте ще раз.' } };
/** The same table, played against the computer. */
export const TicTacToeAgainstComputer: Story = { render: () => <VsComputer game="ttt" onClose={no} /> };
export const FourAgainstComputer: Story = { render: () => <VsComputer game="four" onClose={no} /> };
export const PoolAgainstComputer: Story = { render: () => <VsComputer game="pool" onClose={no} /> };
export const HockeyAgainstComputer: Story = { render: () => <VsComputer game="hockey" onClose={no} /> };
export const PoolMode: Story = { args: { game: 'pool' } };
/** The menu of a games machine. */
export const MachineMenu: Story = { render: () => <GamePicker onSolo={no} onTable={no} onClose={no} /> };

const people = [{ id: '1', name: 'Оксана', here: true, busy: false }, { id: '2', name: 'Тарас', here: true, busy: true }, { id: '3', name: 'Ірина', here: false, busy: false }, { id: '4', name: 'Богдан', here: false, busy: false }];
const pick = { game: 'dice' as const, onInvite: no, onAll: no, onRetry: no, onLink: no, onBack: no };
/** Calling players by name: everyone online in the bar, this hall first. */
export const InvitePlayers: Story = { render: () => <PlayerPicker {...pick} people={people} /> };
/** The list is on its way; after five seconds without it the picker offers to try again (its Error state). */
export const InvitePlayersLoading: Story = { render: () => <PlayerPicker {...pick} people={null} /> };
export const InvitePlayersEmpty: Story = { render: () => <PlayerPicker {...pick} people={[]} /> };

/** A board game has its settings above the ways to play. */
export const ChessSettings: Story = { args: { game: 'chess' } };
export const ChessAgainstComputer: Story = { render: () => <VsComputer game="chess" onClose={no} /> };
