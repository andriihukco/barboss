import type { Meta, StoryObj } from '@storybook/react-vite';
import { RaidHud, RaidResult, type RaidView } from './RaidHud';

const no = () => undefined;
const base: RaidView = { hp: 100, left: 512_000, scrap: 8, weapon: 'pistol', mag: 12, size: 12, reserve: 24, medkits: 2, bombs: 1, shotgun: false, reloading: false, healing: false, out: false, exit: 0 };
const meta = { title: 'Задзеркалля/Рейд', component: RaidHud, decorators: [(S) => <div style={{ position: 'relative', height: 640, background: '#6d7480' }}><S /></div>], args: { v: base, onAct: no } } satisfies Meta<typeof RaidHud>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** Reloading and healing: the actions wait, and the line above says why. */
export const Loading: Story = { args: { v: { ...base, mag: 0, reloading: true, healing: true, hp: 55 } } };
/** In the storm with little health, on the exit plate. */
export const Error: Story = { args: { v: { ...base, hp: 18, out: true, exit: 0.6, left: 31_000 } } };
/** Nothing left to use: the magazine is empty with no spare, no medkits, no bombs. */
export const Empty: Story = { args: { v: { ...base, mag: 0, reserve: 0, medkits: 0, bombs: 0 } } };
/** The shotgun is found: a button to switch appears. */
export const Shotgun: Story = { args: { v: { ...base, weapon: 'shotgun', mag: 6, size: 6, shotgun: true } } };

export const ResultExit: StoryObj<typeof RaidResult> = { render: () => <div style={{ position: 'relative', height: 400, background: '#6d7480' }}><RaidResult r={{ why: 'exit', pay: 80, scrap: 14, kills: 3 }} onClose={no} /></div> };
export const ResultDead: StoryObj<typeof RaidResult> = { render: () => <div style={{ position: 'relative', height: 400, background: '#6d7480' }}><RaidResult r={{ why: 'dead', kills: 1 }} onClose={no} /></div> };
export const ResultEarly: StoryObj<typeof RaidResult> = { render: () => <div style={{ position: 'relative', height: 400, background: '#6d7480' }}><RaidResult r={{ why: 'exit', pay: 0, early: true, scrap: 2, kills: 0 }} onClose={no} /></div> };
/** Brought down by another body: the name is shown. */
export const ResultKilled: StoryObj<typeof RaidResult> = { render: () => <div style={{ position: 'relative', height: 400, background: '#6d7480' }}><RaidResult r={{ why: 'dead', kills: 0, by: 'Бот Ярема' }} onClose={no} /></div> };
