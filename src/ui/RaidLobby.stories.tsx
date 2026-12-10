import type { Meta, StoryObj } from '@storybook/react-vite';
import { RaidBench, RaidDoor, RaidInvite, RaidLobby, type LobbyView } from './RaidLobby';

const no = () => undefined;
const base: LobbyView = { you: 'a', team: null, invite: null, near: null, note: null, until: 0 };
const team = (over: object = {}) => ({ lead: 'a', members: [{ id: 'a', nick: 'Орест' }, { id: 'b', nick: 'Марта' }], queued: false, wait: 0, teams: 0, size: 4, ...over });
const meta = { title: 'Задзеркалля/Лобі рейду', component: RaidLobby, decorators: [(S) => <div style={{ position: 'relative', height: 560, background: '#6d7480' }}><S /></div>], args: { v: base, onAct: no, onClose: no } } satisfies Meta<typeof RaidLobby>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Nobody in a team yet: search alone, or gather a team. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The leader asked who is in the bar; the list is on its way. */
export const Loading: Story = { args: { v: { ...base, team: team(), near: null } }, render: (a) => <RaidLobby {...a} v={{ ...a.v }} /> };
/** A refusal: the team is full. */
export const Error: Story = { args: { v: { ...base, team: team({ members: ['a', 'b', 'c', 'd'].map((id) => ({ id, nick: `Гравець ${id}` })) }), note: 'full' } } };
/** Nobody free in the bar to ask. */
export const Empty: Story = { args: { v: { ...base, team: team(), near: [] } } };
export const TeamOfTwo: Story = { args: { v: { ...base, team: team() } } };
export const Queued: Story = { args: { v: { ...base, team: team({ queued: true, wait: 31_000, teams: 2 }), until: Date.now() + 31_000 } } };
/** A member sees who leads and waits. */
export const Member: Story = { args: { v: { ...base, you: 'b', team: team() } } };

const AtDoor = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', height: 200, background: '#6d7480' }}>{children}</div>;
/** The door in the bar: a door icon and a word. */
export const Door: StoryObj<typeof RaidDoor> = { render: () => <AtDoor><RaidDoor queued={false} onOpen={no} /></AtDoor> };
export const DoorHover: StoryObj<typeof RaidDoor> = { parameters: { pseudo: { hover: true } }, render: () => <AtDoor><RaidDoor queued={false} onOpen={no} /></AtDoor> };
export const DoorActive: StoryObj<typeof RaidDoor> = { parameters: { pseudo: { active: true } }, render: () => <AtDoor><RaidDoor queued={false} onOpen={no} /></AtDoor> };
/** A queue is on: the ring pulses, the wait and the number of teams are written (the twin for people who reduce motion is a steady ring). */
export const DoorQueued: StoryObj<typeof RaidDoor> = { render: () => <AtDoor><RaidDoor queued until={Date.now() + 31_000} teams={2} onOpen={no} /></AtDoor> };
// no Door Loading: the door opens the lobby on the device, nothing is awaited
// no Door Error: the door only opens the lobby; refusals are shown inside it
export const Invite: StoryObj<typeof RaidInvite> = { render: () => <div style={{ position: 'relative', height: 240, background: '#6d7480' }}><RaidInvite from="Марта" onYes={no} onNo={no} /></div> };

const bank = { scrap: 100, gear: { pistol: 1, armor: 0, reload: 3 } };
/** The workbench under the lobby: a level is bought with scrap; a maxed item shows «Повний». */
export const Bench: Story = { args: { bench: { bank, busy: null, error: null, onBuy: no } } };
export const BenchLoading: Story = { args: { bench: { bank: null, busy: null, error: null, onBuy: no } } };
export const BenchBuying: Story = { args: { bench: { bank, busy: 'armor', error: null, onBuy: no } } };
export const BenchError: Story = { args: { bench: { bank, busy: null, error: 'Не вистачає уламків', onBuy: no } } };
export const BenchBroke: Story = { render: () => <div style={{ background: '#6d7480', padding: 12, width: 340 }}><RaidBench bank={{ scrap: 0, gear: { pistol: 0, armor: 0, reload: 0 } }} busy={null} error={null} onBuy={no} /></div> };
