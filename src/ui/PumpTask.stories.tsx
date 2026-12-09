import type { Meta, StoryObj } from '@storybook/react-vite';
import type { PumpView } from '../game/pump';
import { PumpTask } from './PumpTask';

const parts = (...s: PumpView['parts'][number]['state'][]): PumpView['parts'] => s.map((state, i) => ({ col: i + 1, row: 2, state }));
const idle: PumpView = { broken: true, left: 0, team: 0, joined: false, parts: parts('free', 'free', 'free') };
const meta = { title: 'Бар/Зламаний насос', component: PumpTask, decorators: [(S) => <div style={{ position: 'relative', height: 360 }}><S /></div>], args: { view: idle, busy: false, onTake: () => undefined } } satisfies Meta<typeof PumpTask>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Nobody has taken the order: the one button starts the clock. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The tap is on its way to the server. */
export const Loading: Story = { args: { busy: true } };
/** Four are already in: nobody else can join, and the button says why. */
export const Error: Story = { args: { view: { ...idle, left: 120, team: 4 } } };
/** Somebody else's run: join them. */
export const Running: Story = { args: { view: { ...idle, left: 150, team: 2 } } };
/** In the team and carrying a part: no button, only the way on. */
export const Carrying: Story = { args: { view: { broken: true, left: 95, team: 2, joined: true, parts: parts('mine', 'loaded', 'free') } } };
/** In the team with nothing carried yet. */
export const Searching: Story = { args: { view: { broken: true, left: 170, team: 1, joined: true, parts: parts('free', 'free', 'free') } } };
/** Another notice is above (a drink in the line): the panel sits lower. */
export const Stacked: Story = { args: { stacked: true } };
