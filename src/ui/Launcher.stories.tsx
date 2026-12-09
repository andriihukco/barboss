import type { Meta, StoryObj } from '@storybook/react-vite';
import { Launcher } from './Launcher';

const no = () => undefined;
const meta = { title: 'Ігри/Вибір гри', component: Launcher, parameters: { layout: 'fullscreen' }, args: { onSolo: no, onTable: no, onParty: no, onPuzzle: no, onClose: no }, decorators: [(Story) => <div style={{ position: 'fixed', inset: 0 }}><Story /></div>] } satisfies Meta<typeof Launcher>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** A game is starting: its tile waits, the others are held. */
export const Loading: Story = { args: { starting: 'pool' } };
export const Error: Story = { args: { note: 'Гру не вдалося запустити. Спробуйте ще раз.' } };
export const Phone: Story = { parameters: { viewport: { defaultViewport: 'mobile1' } } };
/** At a bar table: only the games played at a table, no machines, billiards or air hockey. */
export const AtTable: Story = { args: { at: 'table' } };
/** Opened from the snake machine: its tile is named, ringed and has the focus. */
export const AtMachine: Story = { args: { first: 'snake' } };
