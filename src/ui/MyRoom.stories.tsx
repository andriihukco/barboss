import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_INTERIOR_CONFIG } from '../game/interior-style';
import { STARTER } from '../game/room';
import { MyRoom, type MyRoomData } from './MyRoom';

/** Answers the component's requests without a server. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };
const mine: MyRoomData = { id: '11111111-1111-1111-1111-111111111111', name: 'Тихий куток', kind: 'private', private: true, layout: STARTER, style: DEFAULT_INTERIOR_CONFIG.floors.upper };

const meta = { title: 'Кімната/Моя кімната', component: MyRoom, beforeEach: answer(() => Promise.resolve(Response.json(mine))), args: { inRoom: false, onGo: () => undefined, onClose: () => undefined } } satisfies Meta<typeof MyRoom>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { beforeEach: answer(() => new Promise(() => undefined)) };
export const Error: Story = { beforeEach: answer(() => Promise.resolve(Response.json({ error: 'offline' }, { status: 500 }))) };
/** The player has no room yet: the form to make one. */
export const NoRoom: Story = { beforeEach: answer(() => Promise.resolve(Response.json(null))) };
