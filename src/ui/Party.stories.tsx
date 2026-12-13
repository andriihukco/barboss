import { inBar } from './testing/inBar';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { PARTY_EMPTY, type PartyState, type TableInfo } from '../net/party';
import { Party } from './Party';

const no = () => undefined;
const table: TableInfo = { id: 't1', game: 'words', phase: 'lobby', host: 'a', code: 'pabc12345', opts: {}, seats: [], result: null, people: [{ id: 'a', name: 'Оксана', team: 0, seat: -1 }, { id: 'b', name: 'Тарас', team: 1, seat: -1 }, { id: 'c', name: 'Іра', team: 0, seat: -1 }] };
const lobby: PartyState = { ...PARTY_EMPTY, phase: 'table', game: 'words', table, me: 'a' };
const meta = { title: 'Ігри/Стіл для компанії', component: Party, parameters: { layout: 'fullscreen' }, args: { state: lobby, onOpen: no, onSit: no, onRefresh: no, onTeam: no, onSet: no, onMix: no, onStart: no, onAgain: no, onMove: no, onClose: no }, decorators: [inBar, (Story) => <div style={{ position: 'fixed', inset: 0 }}><Story /></div>] } satisfies Meta<typeof Party>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The host's lobby for «Поясни слово»: one more player is needed. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** Open tables in the hall. */
export const Active: Story = { args: { state: { ...PARTY_EMPTY, phase: 'pick', game: 'durak', list: [{ id: 't1', game: 'durak', host: 'Тарас', n: 2, max: 6 }, { id: 't2', game: 'durak', host: 'Іра', n: 6, max: 6 }] } } };
export const Loading: Story = { args: { state: { ...PARTY_EMPTY, phase: 'pick', game: 'phone', list: null } } };
export const Error: Story = { args: { state: { ...lobby, no: 'teams' } } };
export const Empty: Story = { args: { state: { ...PARTY_EMPTY, phase: 'pick', game: 'words', list: [] } } };
/** Дурак is over: the result, the prize, and the way to play again. */
export const Won: Story = { args: { state: { ...PARTY_EMPTY, phase: 'table', game: 'durak', me: 'a', view: { loser: 1 }, table: { ...table, game: 'durak', phase: 'end', seats: [{ id: 'a', name: 'Оксана' }, { id: 'b', name: 'Тарас' }], result: { winners: ['a'], prize: { a: 40 } } } } } };
export const Phone: Story = { parameters: { viewport: { defaultViewport: 'mobile1' } } };
const seats = [{ id: 'a', name: 'Оксана' }, { id: 'b', name: 'Тарас' }, { id: 'c', name: 'Іра' }, { id: 'd', name: 'Олег' }];
const going = (game: 'durak' | 'words', view: Record<string, unknown>): PartyState => ({ ...lobby, game, seat: 0, view, table: { ...table, game, phase: 'play', seats, people: seats.map((x, i) => ({ ...x, team: i % 2, seat: i })) } });
export const DurakInPlay: Story = { args: { state: going('durak', { hand: [0, 5, 11, 17, 22, 30], counts: [6, 6, 4, 5], deck: 12, trump: 3, trumpCard: 33, table: [{ a: 3, d: null }], attacker: 1, defender: 0, passed: [false, false, false, false], taking: false, limit: 6, out: [], gone: [false, false, false, false], loser: null, over: false, left: 12 }) } };
export const WordsInPlay: Story = { args: { state: going('words', { teams: [0, 1, 0, 1], gone: [false, false, false, false], score: [4, 2], team: 0, explainer: 0, phase: 'turn', turns: 3, target: 20, most: 20, left: 41, word: 'маяк', letters: 4, done: [], talk: [{ by: 0, text: 'світить кораблям', kind: 'hint' }, { by: 2, text: 'ліхтар', kind: 'guess' }] }) } };
/** The host's choices before the start. */
export const Settings: Story = { args: { state: { ...lobby, game: 'quiz', table: { ...table, game: 'quiz', opts: { topic: 'ua', count: '15', clock: '20' } } } } };
/** Two people at «Смішні відповіді», which needs three: the host adds a computer guest. */
export const ComputerGuests: Story = { args: { state: { ...lobby, game: 'jest', table: { ...table, game: 'jest', people: [{ id: 'a', name: 'Оксана', team: 0, seat: -1 }, { id: 'b', name: 'Тарас', team: 1, seat: -1 }, { id: 'bot:1', name: 'Остап', team: 0, seat: -1 }] } } } };
/** A guest who is not the host sees the computer guests but cannot change them. */
export const ComputerGuestsGuest: Story = { args: { state: { ...lobby, me: 'b', game: 'quiz', table: { ...table, game: 'quiz', people: [{ id: 'a', name: 'Оксана', team: 0, seat: -1 }, { id: 'b', name: 'Тарас', team: 1, seat: -1 }, { id: 'bot:1', name: 'Остап', team: 0, seat: -1 }] } } } };
