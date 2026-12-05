import type { Meta, StoryObj } from '@storybook/react-vite';
import type { LineState } from '../game/queue';
import { KaraokeQueue } from './KaraokeQueue';

const line = (you: LineState['you'], extra: Partial<LineState> = {}): LineState => ({ t: 'q', singer: { id: 'a', nick: 'Оксана', left: 134, song: 'Не пара — Арсен' }, asking: null, line: [{ id: 'b', nick: 'Тарас', song: 'Shape of You — Ed Sheeran' }, { id: 'c', nick: 'Гість', song: 'Україна — Тарас Петриненко' }], you, place: you === 'line' ? 2 : 0, ...extra });
const meta = { title: 'Караоке/Черга', component: KaraokeQueue, args: { line: line('none'), busy: false, error: '', onMove: () => undefined }, decorators: [(S) => <div style={{ maxWidth: 400 }}><S /></div>] } satisfies Meta<typeof KaraokeQueue>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } }, args: { line: line('line') } };
export const Loading: Story = { args: { busy: true } };
export const Error: Story = { args: { error: 'Немає зв’язку із залою. Спробуйте ще раз' } };
/** The next in line is asked, and has ten seconds to press start. */
export const Asked: Story = { args: { line: line('asking', { singer: null, asking: { id: 'me', nick: 'Ви', left: 9, song: 'Believer — Imagine Dragons' } }) } };
export const Singing: Story = { args: { line: line('singing', { singer: { id: 'me', nick: 'Ви', left: 171, song: 'Believer — Imagine Dragons' } }) } };
export const FreeMicrophone: Story = { args: { line: line('none', { singer: null, line: [] }) } };
