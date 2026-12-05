import type { Meta, StoryObj } from '@storybook/react-vite';
import { TableGame, VsComputer } from './TableGame';

const no = () => undefined;
const meta = { title: 'Ігри/Гра за столиком', component: TableGame, args: { game: 'ttt', onComputer: no, onGuests: no, onLink: no, onClose: no } } satisfies Meta<typeof TableGame>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The link is being made: the buttons wait. */
export const Loading: Story = { args: { busy: true } };
export const Error: Story = { args: { game: 'four', note: 'Не вдалося створити посилання. Спробуйте ще раз.' } };
/** The same table, played against the computer. */
export const TicTacToeAgainstComputer: Story = { render: () => <VsComputer game="ttt" onClose={no} /> };
export const FourAgainstComputer: Story = { render: () => <VsComputer game="four" onClose={no} /> };
