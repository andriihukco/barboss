import { inBar } from './testing/inBar';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Screen } from '../game/company/screen';
import { PUZZLE_EMPTY, type PuzzleState } from '../net/puzzle';
import { PuzzlePlay } from './PuzzlePlay';
import './company.css';

const no = () => undefined;
const view = (v: Partial<Screen>): Screen => ({ title: '', say: '', left: 0, turn: null, gone: [], over: false, ...v });
const sudoku = view({ title: 'Лишилося: 47', say: 'Оберіть клітинку й цифру', row: true, grid: { cols: 9, square: true, boxes: true, cells: Array.from({ length: 81 }, (_, i) => ({ id: String(i), text: i % 3 === 0 ? String(((i * 5) % 9) + 1) : '', can: i % 3 !== 0, tone: i === 1 ? 'sel' as const : i % 3 === 0 ? 'given' as const : undefined })) }, choices: ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => ({ id: d, label: d, can: true })).concat({ id: '0', label: 'Стерти', can: true }) });
const on = (s: Partial<PuzzleState>): PuzzleState => ({ ...PUZZLE_EMPTY, game: 'sudoku', view: sudoku, ...s });

const meta = { title: 'Ігри/Головоломка', component: PuzzlePlay, parameters: { layout: 'fullscreen' }, args: { game: 'sudoku', state: PUZZLE_EMPTY, onStart: no, onMove: no, onClose: no, onMenu: no }, decorators: [inBar, (Story) => <div style={{ position: 'fixed', inset: 0 }}><Story /></div>] } satisfies Meta<typeof PuzzlePlay>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Before the start: what it is, the settings, the records. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** A board in play. */
export const Active: Story = { args: { state: on({}) } };
export const Loading: Story = { args: { state: { ...PUZZLE_EMPTY, game: 'sudoku', sending: true } } };
export const Error: Story = { args: { state: { ...PUZZLE_EMPTY, lost: true } } };
export const Won: Story = { args: { state: on({ view: { ...sudoku, over: true, say: 'Розв’язано' }, end: { score: 2412, win: true, prize: 30, saved: true } }) } };
export const Word: Story = { args: { game: 'daily', state: { ...PUZZLE_EMPTY, game: 'daily', view: view({ title: 'Спроба 3 з 6', say: 'Напишіть слово', grid: { cols: 5, square: true, cells: Array.from({ length: 30 }, (_, i) => ({ id: String(i), text: 'КЕЛИХКУХОЛ'[i] ?? '', tone: i < 10 ? (['hit', 'miss', 'near'] as const)[i % 3] : undefined, mark: i < 10 ? ['тут', 'нема', 'є'][i % 3] : undefined })) }, input: { do: 'say', label: 'Слово з 5 літер', button: 'Спробувати', max: 5 } }) } } };
export const Phone: Story = { args: { state: on({}) }, parameters: { viewport: { defaultViewport: 'mobile1' } } };
