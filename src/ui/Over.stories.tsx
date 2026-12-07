import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Run } from '../game/stats';
import { Summary } from './Over';

const run: Run = { since: Date.now() - 42 * 60_000, earned: 300, topped: 100, bought: { beer: [3, 120], cola: [1, 35] }, songs: { 100004: 2, 100007: 1 }, cigs: 4, games: { pool: 2, dice: 1 }, metres: 820 };
const meta = { title: 'Гра/Підсумки', component: Summary, args: { cause: 'car', run, onAgain: () => undefined }, decorators: [(S) => <div style={{ position: 'relative', height: 760 }}><S /></div>] } satisfies Meta<typeof Summary>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focusVisible: true } } };
// no Loading: the summary is drawn from the life's own numbers kept in the browser; nothing is fetched
// no Error: nothing is fetched, so nothing can fail; an unknown song shows as «Пісня бару»
/** A life with nothing in it: the tables hide themselves. */
export const Empty: Story = { args: { cause: 'health', run: { since: Date.now() - 60_000, earned: 0, topped: 0, bought: {}, songs: {}, cigs: 0, games: {}, metres: 3 } } };
