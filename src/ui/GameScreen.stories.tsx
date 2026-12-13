import type { Meta, StoryObj } from '@storybook/react-vite';
import { GameScreen, Leaders } from './GameScreen';

/** Answers the component's requests without a server. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };
const top = answer(() => Promise.resolve(Response.json([{ nick: 'Оксана', best: 12, me: false, place: 1 }, { nick: 'Тарас', best: 9, me: true, place: 2 }])));

const meta = { title: 'Ігри/Екран гри', component: GameScreen, beforeEach: top, args: { title: 'Пінбол', onClose: () => undefined, children: <div className="game-over"><div className="panel"><Leaders game="pinball" /></div></div> } } satisfies Meta<typeof GameScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { beforeEach: answer(() => new Promise(() => undefined)) };
export const Error: Story = { beforeEach: answer(() => Promise.resolve(Response.json({ error: 'offline' }, { status: 500 }))) };
/** A game with help and a way out that asks first: open «Як грати» (the game stands still), or try Escape. */
export const WithHelp: Story = { args: { game: 'pinball', title: 'Пінбол', leaveNote: 'Вихід зараховується як поразка: суперник виграє.', onPause: () => undefined } };
