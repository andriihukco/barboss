import type { Meta, StoryObj } from '@storybook/react-vite';
import { PARTY_EMPTY, type PartyState, type TableInfo } from '../net/party';
import { Party, TableCall } from './Party';

const no = () => undefined;
const table: TableInfo = { id: 't1', game: 'words', phase: 'lobby', host: 'a', code: 'pabc12345', seats: [], result: null, people: [{ id: 'a', name: 'Оксана', team: 0, seat: -1 }, { id: 'b', name: 'Тарас', team: 1, seat: -1 }, { id: 'c', name: 'Іра', team: 0, seat: -1 }] };
const lobby: PartyState = { ...PARTY_EMPTY, phase: 'table', game: 'words', table, me: 'a' };
const meta = { title: 'Ігри/Стіл для компанії', component: Party, parameters: { layout: 'fullscreen' }, args: { state: lobby, onOpen: no, onSit: no, onRefresh: no, onTeam: no, onMix: no, onStart: no, onAgain: no, onMove: no, onClose: no }, decorators: [(Story) => <div style={{ position: 'fixed', inset: 0 }}><Story /></div>] } satisfies Meta<typeof Party>;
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
export const Invitation: StoryObj<typeof TableCall> = { render: () => <TableCall call={{ id: 't1', game: 'durak', name: 'Тарас' }} onYes={no} onNo={no} /> };
export const Phone: Story = { parameters: { viewport: { defaultViewport: 'mobile1' } } };
