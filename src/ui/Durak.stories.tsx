import type { Meta, StoryObj } from '@storybook/react-vite';
import { Durak, type DurakView } from './Durak';

const no = () => undefined;
// Trump: hearts. A card is suit * 9 + rank, where rank 0 is a six.
const base: DurakView = { hand: [2, 11, 19, 24, 30, 35], counts: [6, 5, 4], deck: 14, trump: 3, trumpCard: 33, table: [], attacker: 0, defender: 1, passed: [false, false, false], taking: false, limit: 6, out: [], gone: [false, false, false], loser: null, over: false, left: 30 };
const meta = { title: 'Ігри/Дурак', component: Durak, parameters: { layout: 'fullscreen' }, args: { v: base, seat: 0, names: ['Оксана', 'Тарас', 'Іра'], onMove: no }, decorators: [(Story) => <div className="game" style={{ position: 'fixed' }}><div className="game-body"><Story /></div></div>] } satisfies Meta<typeof Durak>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Your lead: every card can open the round. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** You defend: only cards that beat the open one stand up. */
export const Active: Story = { args: { seat: 1, names: ['Оксана', 'Тарас', 'Іра'], v: { ...base, hand: [4, 8, 13, 28, 31, 34], table: [{ a: 2, d: 5 }, { a: 11, d: null }], left: 22 } } };
/** A move went out and its answer has not come yet: the hand waits. */
export const Loading: Story = { args: { sending: true, v: { ...base, table: [{ a: 2, d: null }] } } };
/** The defender takes; the deck is gone and one player has left. */
export const Error: Story = { args: { v: { ...base, deck: 0, trumpCard: null, taking: true, table: [{ a: 2, d: null }, { a: 20, d: null }], gone: [false, false, true], counts: [5, 4, 0] } } };
export const Phone: Story = { parameters: { viewport: { defaultViewport: 'mobile1' } } };
