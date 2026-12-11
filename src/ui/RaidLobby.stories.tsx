import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_STATS } from '../game/ranks';
import { RaidBench, RaidDoor, RaidInvite, RaidLobby, type LobbyView } from './RaidLobby';

const no = () => undefined;
const base: LobbyView = { you: 'a', team: null, invite: null, near: null, note: null, until: 0 };
const look = { ...DEFAULT_APPEARANCE };
const who = (id: string, nick: string, ready = true) => ({ id, nick, look, ready });
const team = (over: object = {}) => ({ lead: 'a', members: [who('a', 'Орест'), who('b', 'Марта', false)], queued: false, wait: 0, teams: 0, size: 4, ...over });
const meta = { title: 'Задзеркалля/Лобі рейду', component: RaidLobby, decorators: [(S) => <div style={{ position: 'relative', width: 'min(480px, 100vw)', height: 640, background: '#6d7480' }}><S /></div>], args: { v: base, onAct: no, onClose: no } } satisfies Meta<typeof RaidLobby>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Nobody in a team yet: the rules in three tiles, and the choice to search alone or gather a team. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The leader opened the list of people in the bar and it is on its way. */
export const Loading: Story = { args: { asking: true, v: { ...base, team: team(), near: null } } };
/** A refusal: not everybody is ready. */
export const Error: Story = { args: { v: { ...base, team: team(), note: 'unready' } } };
/** Nobody free in the bar to ask. */
export const Empty: Story = { args: { asking: true, v: { ...base, team: team(), near: [] } } };
/** The list of people to ask, one of them already asked. */
export const Near: Story = { args: { asking: true, v: { ...base, team: team(), near: [{ id: 'x', nick: 'Яринка', look }, { id: 'y', nick: 'Тарас', look }] } } };
/** The leader waits for Марта: the main button is off and says why. */
export const TeamOfTwo: Story = { args: { v: { ...base, team: team() } } };
export const AllReady: Story = { args: { v: { ...base, team: team({ members: [who('a', 'Орест'), who('b', 'Марта'), who('c', 'Яринка')] }) } } };
export const Queued: Story = { args: { v: { ...base, team: team({ members: [who('a', 'Орест'), who('b', 'Марта')], queued: true, wait: 31_000, teams: 2 }), until: Date.now() + 31_000 } } };
/** A member who is not ready: the main button is «Готовий». */
export const Member: Story = { args: { v: { ...base, you: 'b', team: team() } } };
export const MemberReady: Story = { args: { v: { ...base, you: 'b', team: team({ members: [who('a', 'Орест'), who('b', 'Марта')] }) } } };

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
export const BenchBroke: Story = { render: () => <div style={{ background: '#6d7480', padding: 12, width: 440 }}><RaidBench bank={{ scrap: 0, gear: { pistol: 0, armor: 0, reload: 0 } }} busy={null} error={null} onBuy={no} /></div> };

/** Everything bought: epic frames and «Повний». */
export const BenchMaxed: Story = { render: () => <div style={{ background: '#6d7480', padding: 12, width: 440 }}><RaidBench bank={{ scrap: 500, gear: { pistol: 3, armor: 3, reload: 3 } }} busy={null} error={null} onBuy={no} /></div> };

/** The mirror bar's lobby: three to a team, round rules, and the four roles (one open, three shut with what opens them). */
export const Round: Story = { args: { round: { stats: { ...EMPTY_STATS, acts: { song_sung: 30 } }, role: 'singer', onRole: no }, v: { ...base, round: true } } };
/** The same with no role open yet. */
export const RoundNoRoles: Story = { args: { round: { stats: EMPTY_STATS, role: null, onRole: no }, v: { ...base, round: true, team: team({ size: 3 }) } } };

/** The board of the mirror bar: one big button in the middle while the hero stands before it. */
export const Board: StoryObj<typeof RaidDoor> = { render: () => <AtDoor><RaidDoor round queued={false} onOpen={no} /></AtDoor> };
export const BoardSearching: StoryObj<typeof RaidDoor> = { render: () => <AtDoor><RaidDoor round queued onOpen={no} until={Date.now() + 25_000} teams={1} /></AtDoor> };
