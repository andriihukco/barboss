import type { Meta, StoryObj } from '@storybook/react-vite';
import { RaidHud, RaidResult, type RaidResultView, type RaidView } from './RaidHud';

const no = () => undefined;
const base: RaidView = { hp: 100, left: 512_000, scrap: 8, kills: 1, x: 18, z: -12, armor: 0, mates: [], weapon: 'pistol', mag: 12, size: 12, reserve: 24, medkits: 2, bombs: 1, shotgun: false, reloading: false, healing: false, out: false, exit: 0 };
const meta = { title: 'Задзеркалля/Рейд', component: RaidHud, decorators: [(S) => <div style={{ position: 'relative', width: 420, height: 640, background: '#6d7480' }}><S /></div>], args: { v: base, onAct: no } } satisfies Meta<typeof RaidHud>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** Reloading and healing: the actions wait, and the line above says why. */
export const Loading: Story = { args: { v: { ...base, mag: 0, reloading: true, healing: true, hp: 55 } } };
/** In the storm with little health, on the exit plate. */
export const Error: Story = { args: { v: { ...base, hp: 18, out: true, exit: 0.6, left: 31_000 } } };
/** The storm has started closing, three kills. */
export const Storm: Story = { args: { v: { ...base, left: 200_000, kills: 3 } } };
/** Nothing left to use: the magazine is empty with no spare, no medkits, no bombs. */
export const Empty: Story = { args: { v: { ...base, mag: 0, reserve: 0, medkits: 0, bombs: 0 } } };
/** Seen through the hero's own eyes: a sight in the middle, a fire button, and the view button says how to go back. */
export const Eyes: Story = { args: { v: { ...base, eyes: true }, onView: no, onFire: no } };
/** First person with an empty magazine: the sight dims, the reload is the one to press. */
export const EyesEmpty: Story = { args: { v: { ...base, eyes: true, mag: 0 }, onView: no, onFire: no } };
/** The shotgun is found: a button to switch appears. */
export const Shotgun: Story = { args: { v: { ...base, weapon: 'shotgun', mag: 6, size: 6, shotgun: true } } };

const Card = ({ r }: { r: RaidResultView }) => <div style={{ position: 'relative', height: 460, background: '#6d7480' }}><RaidResult r={r} onClose={no} onAgain={no} /></div>;
type Res = StoryObj<typeof RaidResult>;
/** A live exit: the reward, the scrap kept and the kills; «Ще раз» is the main button. */
export const ResultExit: Res = { render: () => <Card r={{ why: 'exit', pay: 80, scrap: 14, kills: 3 }} /> };
export const ResultDead: Res = { render: () => <Card r={{ why: 'dead', kills: 1 }} /> };
export const ResultEarly: Res = { render: () => <Card r={{ why: 'exit', pay: 0, early: true, scrap: 2, kills: 0 }} /> };
/** Brought down by another body: the name is shown. */
export const ResultKilled: Res = { render: () => <Card r={{ why: 'dead', kills: 0, by: 'Бот Ярема' }} /> };
export const ResultTime: Res = { render: () => <Card r={{ why: 'time', kills: 2 }} /> };
/** The server could not confirm the moves: the raid was closed. */
export const ResultMoves: Res = { render: () => <Card r={{ why: 'moves' }} /> };
export const ResultHover: Res = { parameters: { pseudo: { hover: true } }, render: () => <Card r={{ why: 'exit', pay: 80, scrap: 14, kills: 3 }} /> };
export const ResultActive: Res = { parameters: { pseudo: { active: true } }, render: () => <Card r={{ why: 'exit', pay: 80, scrap: 14, kills: 3 }} /> };
// no Result Loading: the card appears when the server has already decided the pay
// no Result Error: a failed raid is a result of its own (dead, time, moves), not an error of the card

/** Workbench armour level 2: a chip with the share of damage it takes off. */
export const Armored: Story = { args: { v: { ...base, armor: 2 } } };
/** Standing in the exit room: the arrow gives way to the word. */
export const AtExit: Story = { args: { v: { ...base, x: 0.5, z: 0.5, armor: 3 } } };
