import type { Meta, StoryObj } from '@storybook/react-vite';
import { EMPTY_STATS } from '../game/ranks';
import { RolePicker, RoundHud, RoundResult, type RoundResultView, type RoundView } from './RaidRound';

const no = () => undefined, NOW = 1_000_000;
const base: RoundView = { round: 3, phase: 'action', you: 'atk', mine: 1, theirs: 1, alive: [3, 3], until: NOW + 61_000, hp: 100, mag: 12, size: 12, reloading: false, weapon: 'pistol', dead: false, shotgun: false, role: 'singer', ready: [0, 0], hold: null };
const meta = { title: 'Задзеркалля/Раунд', component: RoundHud, decorators: [(S) => <div style={{ position: 'relative', width: 420, height: 640, background: '#6d7480' }}><S /></div>], args: { v: base, now: NOW, onAbility: no, onHold: no, onReload: no, onSwitch: no } } satisfies Meta<typeof RoundHud>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The magazine is reloading and the first ability counts down. */
export const Loading: Story = { args: { v: { ...base, mag: 0, reloading: true, ready: [NOW + 23_000, 0] } } };
/** Out of the round with little health left behind: the abilities are shut and the line says why. */
export const Error: Story = { args: { v: { ...base, dead: true, hp: 0, alive: [2, 3] } } };
/** The attackers stand on a site: the main button plants. */
export const Plant: Story = { args: { v: { ...base, hold: 'plant', device: null } } };
export const Planting: Story = { args: { v: { ...base, hold: 'plant', device: { state: 'planting' } } } };
/** The device is down: the defenders defuse, the clock is the fuse. */
export const Planted: Story = { args: { v: { ...base, you: 'def', hold: 'defuse', device: { state: 'planted', until: NOW + 31_000 } } } };
export const Prep: Story = { args: { v: { ...base, phase: 'prep', until: NOW + 6_000, round: 1, mine: 0, theirs: 0 } } };
export const RoundWon: Story = { args: { v: { ...base, phase: 'post', until: NOW + 4_000, mine: 2, win: { you: true, why: 'boom' } } } };
export const RoundLost: Story = { args: { v: { ...base, phase: 'post', until: NOW + 4_000, theirs: 2, win: { you: false, why: 'eliminated' } } } };
export const SideSwap: Story = { args: { v: { ...base, phase: 'prep', round: 7, swap: true, you: 'def' } } };
/** A player with no role has no ability buttons. */
export const NoRole: Story = { args: { v: { ...base, role: null } } };
export const Shotgun: Story = { args: { v: { ...base, weapon: 'shotgun', mag: 6, size: 6, shotgun: true, role: 'barman' } } };

const Card = ({ r }: { r: RoundResultView }) => <div style={{ position: 'relative', height: 460, background: '#6d7480' }}><RoundResult r={r} onClose={no} onAgain={no} /></div>;
type Res = StoryObj<typeof RoundResult>;
export const ResultWin: Res = { render: () => <Card r={{ won: true, pay: 60, score: [7, 4], mine: 'a', rounds: 11, kills: 6 }} /> };
export const ResultLoss: Res = { render: () => <Card r={{ won: false, pay: 0, score: [7, 5], mine: 'b', rounds: 12, kills: 2 }} /> };
export const ResultNoPay: Res = { render: () => <Card r={{ won: true, pay: 0, score: [7, 6], mine: 'a', rounds: 13, kills: 4 }} /> };
export const ResultHover: Res = { parameters: { pseudo: { hover: true } }, render: () => <Card r={{ won: true, pay: 60, score: [7, 4], mine: 'a', rounds: 11, kills: 6 }} /> };
export const ResultActive: Res = { parameters: { pseudo: { active: true } }, render: () => <Card r={{ won: true, pay: 60, score: [7, 4], mine: 'a', rounds: 11, kills: 6 }} /> };

const picked = { ...EMPTY_STATS, acts: { song_sung: 30 } };
const RoleStoryPicker = (p: Omit<Parameters<typeof RolePicker>[0], 'onPick'>) => <div style={{ width: 360, padding: 12, background: '#f4efe6' }}><RolePicker {...p} onPick={no} /></div>;
type Roles = StoryObj<typeof RoleStoryPicker>;
/** One open role (singer), three shut ones with what opens them. */
export const RolesDefault: Roles = { render: () => <RoleStoryPicker stats={picked} role={null} /> };
export const RolesChosen: Roles = { render: () => <RoleStoryPicker stats={picked} role="singer" /> };
export const RolesHover: Roles = { parameters: { pseudo: { hover: true } }, render: () => <RoleStoryPicker stats={picked} role={null} /> };
export const RolesActive: Roles = { parameters: { pseudo: { active: true } }, render: () => <RoleStoryPicker stats={picked} role={null} /> };
export const RolesLoading: Roles = { render: () => <RoleStoryPicker stats={picked} role="singer" busy /> };
/** A teammate has the role: the note says so. */
export const RolesError: Roles = { render: () => <RoleStoryPicker stats={picked} role={null} taken="singer" /> };
export const RolesEmpty: Roles = { render: () => <RoleStoryPicker stats={EMPTY_STATS} role={null} /> };
