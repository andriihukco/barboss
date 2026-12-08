import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { Seat, Seats } from './Seat';
import './games.css';

const meta = { title: 'Ігри/Місце гравця', component: Seat, args: { name: 'Оксана', role: 'me', look: DEFAULT_APPEARANCE, score: 3, turn: true, seconds: 24 }, decorators: [(S) => <div className="game" style={{ position: 'fixed' }}><div className="game-main"><Seats><S /><Seat name="Тарас" role="rival" score={1} /></Seats></div></div>] } satisfies Meta<typeof Seat>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
// no Hover: a seat shows who plays; it is not a control
// no Active: a seat shows who plays; it is not a control
/** The looks are not known (another hall): the first letter stands in. */
export const Loading: Story = { args: { look: undefined, name: 'Гість', role: 'player', turn: false, score: undefined, note: 'Чекає' } };
/** The player left the game. */
export const Error: Story = { args: { role: 'player', gone: true, note: 'Вийшов', turn: false } };
export const Team: Story = { args: { role: 'player', host: true, team: { id: 0, name: 'Червоні' }, turnWord: 'Пояснює', score: undefined } };
/** A company of ten: the row scrolls to the one whose turn it is. */
export const Company: Story = { render: () => <>{Array.from({ length: 10 }, (_, i) => <Seat key={i} name={`Гравець ${i + 1}`} turn={i === 7} note="6 карт" />)}</> };
