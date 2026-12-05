import type { Meta, StoryObj } from '@storybook/react-vite';
import type { LineState } from '../game/queue';
import { Karaoke } from './Karaoke';

const line = (you: LineState['you']): LineState => ({ t: 'q', singer: { id: 'a', nick: 'Оксана', left: 134, song: 'Не пара — Арсен' }, asking: null, line: [{ id: 'b', nick: 'Тарас', song: 'Shape of You — Ed Sheeran' }], you, place: you === 'line' ? 1 : 0 });
const noop = () => undefined;
const meta = { title: 'Караоке/Вікно', component: Karaoke, decorators: [(S) => <div style={{ position: 'relative', height: 700 }}><S /></div>], args: { intro: () => null, name: 'Оксана', stage: () => null, onWin: noop, onClose: noop, onHear: noop, onShare: noop, voice: { on: false, toggle: noop }, line: line('none'), lineBusy: false, lineError: '', onLine: noop } } satisfies Meta<typeof Karaoke>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } }, args: { line: line('line') } };
export const Loading: Story = { args: { lineBusy: true } };
export const Error: Story = { args: { lineError: 'Немає зв’язку із залою. Спробуйте ще раз' } };
/** Your turn: the singing screens open. */
export const YourTurn: Story = { args: { line: line('singing') } };
/** Nobody sings and nobody waits: the song menu is open at once, and picking a song takes the microphone. */
export const EmptyQueue: Story = { args: { line: { t: 'q', singer: null, asking: null, line: [], you: 'none', place: 0 } } };
/** Your turn came: ten seconds to press start. */
export const Asked: Story = { args: { line: { t: 'q', singer: null, asking: { id: 'me', nick: 'Ви', left: 9, song: 'Believer — Imagine Dragons' }, line: [], you: 'asking', place: 0 } } };
