import { inBar } from '../../.storybook/gameLink';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { rack } from '../game/pool';
import { EMPTY } from '../net/match';
import { Match } from './Match';

/** Answers the component's requests without a server. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };
const top = answer(() => Promise.resolve(Response.json([{ nick: 'Оксана', best: 12, me: false, place: 1 }, { nick: 'Тарас', best: 9, me: true, place: 2 }])));

const rival = { id: '1', name: 'Тарас' }, no = () => undefined;
const play = { ...EMPTY, phase: 'play' as const, rival, until: Date.now() + 25000 };
const meta = { title: 'Ігри/Матч', component: Match, decorators: [inBar], beforeEach: top, args: { state: { ...play, game: 'pool', pool: rack() }, me: 'Оксана', puck: () => null, onMove: no, onSeek: no, onAgain: no, onClose: no } } satisfies Meta<typeof Match>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { state: { ...EMPTY, phase: 'wait', game: 'ttt' } } };
/** Waiting for a friend to open the table link. */
export const WaitingForFriend: Story = { args: { state: { ...EMPTY, phase: 'wait', game: 'four', link: 'a1b2c3d4' } } };
export const Won: Story = { args: { state: { ...play, phase: 'end', game: 'ttt', end: { winner: 0, why: 'won', prize: 20 } } } };
export const Error: Story = { args: { state: { ...play, phase: 'end', game: 'four', end: { winner: null, why: 'left', prize: 0 } } } };
/** Dice for two, the player's throw: the rival has thrown 7, the round waits for the player. */
export const Dice: Story = { args: { state: { ...play, game: 'dice', turn: 0, dice: { rolls: [null, [3, 4]], last: [[6, 2], [1, 3]], score: [1, 0], round: 1, turn: 0, winner: null } } } };
