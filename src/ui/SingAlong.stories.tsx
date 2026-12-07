import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';
import { DEMO_LISTS, DEMO_SONGS } from './musicDemo';
import { SingAlong } from './SingAlong';

/** Answers the outside services (Apple search, LRCLIB) without a network. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (/itunes\.apple\.com|lrclib\.net/.test(String(url)) ? reply() : real(url, init)); return () => { window.fetch = real; }; };

const meta = {
  title: 'Караоке/Меню диска',
  component: SingAlong,
  decorators: [(Story) => <div className="dvd" style={{ position: 'relative', height: '100dvh' }}><Story /></div>],
  args: { line: { t: 'q', singer: { id: 'me', nick: 'Ви', left: 170, song: '' }, asking: null, line: [{ id: 'b', nick: 'Тарас', song: 'Shape of You — Ed Sheeran' }], you: 'singing', place: 0 }, lineBusy: false, lineError: '', onLine: () => undefined, onDone: () => undefined, onLeave: () => undefined, intro: () => null, name: 'Оксана', stage: () => null, onWin: () => undefined, onHear: () => undefined, onShare: () => undefined, onClose: () => undefined, voice: { on: false, toggle: () => undefined }, catalog: { songs: DEMO_SONGS, lists: DEMO_LISTS } },
  beforeEach: answer(() => Promise.reject(new TypeError('offline'))),
} satisfies Meta<typeof SingAlong>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The library is still on its way. */
export const Loading: Story = { args: { catalog: null } };
/** A search with no match. */
export const Error: Story = { play: async ({ canvasElement }) => { await userEvent.type(within(canvasElement).getByLabelText('Пошук пісні'), 'Queen'); } };
/** The admin has uploaded nothing for the karaoke yet. */
export const Empty: Story = { args: { catalog: { songs: [], lists: [] } } };
/** A decade with its genres. */
export const Decade: Story = { play: async ({ canvasElement }) => { await userEvent.click(within(canvasElement).getByRole('tab', { name: /2010-ті/ })); } };
/** A phone: the shelves fold into one row on top. */
export const Phone: Story = { decorators: [(S) => <div className="dvd" style={{ position: 'relative', width: 375, height: 760 }}><S /></div>] };
