import type { Meta, StoryObj } from '@storybook/react-vite';
import { MazeHud } from './MazeHud';

const no = () => undefined;
const friends = [{ id: 'a', name: 'Андрій', rooms: 6, turn: 0.8 }, { id: 'b', name: 'Оксана', rooms: 0, turn: 0 }];
const meta = { title: 'Задзеркалля/Панель', component: MazeHud, decorators: [(S) => <div style={{ position: 'relative', height: 640, background: '#c9b46a' }}><S /></div>], args: { depth: 7, best: 23, finds: 12, stars: 3, toast: { name: 'Срібна м’ята', color: '#b9f3df', state: 'ok' }, friends, going: null, onBack: no, onGo: no } } satisfies Meta<typeof MazeHud>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** A find is waiting for the server, and the player is on the way to a friend. */
export const Loading: Story = { args: { toast: { name: 'Зірка', color: '#fff3a8', state: 'wait' }, going: 'a' } };
/** The server refused: the friend left the maze. */
export const Error: Story = { args: { toast: { name: 'Зоряна вишня', color: '#ff4f7b', state: 'no' }, error: 'Друга вже немає в Задзеркаллі' } };
/** The day's limit is reached: finds still glow, but give nothing. */
export const Full: Story = { args: { finds: 40, stars: 15, toast: { name: 'Нічний лайм', color: '#9be15d', state: 'limit' } } };
/** Alone, nothing found yet. */
export const Empty: Story = { args: { finds: 0, stars: 0, toast: null, friends: [] } };
/** A golden chest: stars for everybody in the room. */
export const Chest: Story = { args: { toast: { name: 'Скриня золотої кімнати', color: '#ffd45c', state: 'ok', got: 5 } } };
