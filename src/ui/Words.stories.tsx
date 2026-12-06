import type { Meta, StoryObj } from '@storybook/react-vite';
import { Words, type WordsView } from './Words';

const no = () => undefined;
const base: WordsView = { teams: [0, 1, 0, 1], gone: [false, false, false, false], score: [3, 2], team: 0, explainer: 0, phase: 'turn', turns: 4, target: 10, most: 12, left: 42, word: 'парасолька', letters: 10, done: [{ word: 'кавун', ok: true }], talk: [{ by: 0, text: 'від дощу', kind: 'hint' }, { by: 2, text: 'плащ', kind: 'guess' }] };
const meta = { title: 'Ігри/Поясни слово', component: Words, parameters: { layout: 'fullscreen' }, args: { v: base, seat: 0, names: ['Оксана', 'Тарас', 'Іра', 'Олег'], onMove: no }, decorators: [(Story) => <div className="game" style={{ position: 'fixed' }}><div className="game-body"><Story /></div></div>] } satisfies Meta<typeof Words>;
export default meta;
type Story = StoryObj<typeof meta>;

/** You explain: the word, a hint field and the skip. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** Your teammate explains; you guess, and the last guess was right. */
export const Active: Story = { args: { seat: 2, v: { ...base, talk: [...base.talk, { by: 2, text: 'парасолька', kind: 'ok' }] } } };
/** The countdown before a turn, with last turn's words. */
export const Loading: Story = { args: { v: { ...base, phase: 'ready', left: 4, word: '', done: [{ word: 'кавун', ok: true }, { word: 'ліхтар', ok: false }, { word: 'губка', ok: null }] } } };
/** The other team's turn: the field is closed and says why. */
export const Error: Story = { args: { seat: 1 } };
export const Phone: Story = { parameters: { viewport: { defaultViewport: 'mobile1' } } };
