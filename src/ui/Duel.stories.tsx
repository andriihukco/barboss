import { inBar } from '../../.storybook/gameLink';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Duel } from './Duel';

const no = () => undefined, guest = { id: 'npc1', name: 'Богдан', real: false }, person = { id: 'p1', name: 'Тарас', real: true };
const meta = { title: 'Ігри/Дуель', component: Duel, decorators: [inBar, (S) => <div style={{ position: 'fixed', inset: 0 }}><S /></div>], args: { rival: guest, inbox: [], send: no, onWin: no, onClose: no } } satisfies Meta<typeof Duel>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A computer guest: the player picks a game, the server judges every round. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** A real player has been asked and has not answered yet. */
export const Loading: Story = { args: { rival: { ...person, game: 'rps' }, inbox: [] } };
/** The other player declined. */
export const Error: Story = { args: { rival: { ...person, game: 'rps' }, inbox: [{ from: 'p1', to: 'me', kind: 'no', game: 'rps' }] } };
