import type { Meta, StoryObj } from '@storybook/react-vite';
import { Reel, Telephone, type TelephoneView } from './Telephone';

const no = () => undefined;
const cat = [[0, 2, 60, 120, 70, 80, 90, 100, 120, 70, 130, 110, 160, 120, 180, 170, 140, 200, 90, 200, 60, 160, 60, 120], [2, 1, 100, 130, 105, 135], [2, 1, 140, 130, 145, 135], [3, 2, 180, 170, 230, 120]];
const base: TelephoneView = { phase: 'play', step: 1, steps: 4, left: 63, gone: [false, false, false, false], kind: 'draw', before: { by: 3, text: 'Кіт грає на бандурі' }, sent: false, ready: 1, of: 4 };
const meta = { title: 'Ігри/Зіпсований телефон', component: Telephone, parameters: { layout: 'fullscreen' }, args: { v: base, seat: 0, names: ['Оксана', 'Тарас', 'Іра', 'Олег'], onMove: no }, decorators: [(Story) => <div className="game" style={{ position: 'fixed' }}><div className="game-body"><Story /></div></div>] } satisfies Meta<typeof Telephone>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Draw the phrase you got. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** Write what the drawing shows. */
export const Active: Story = { args: { v: { ...base, step: 2, kind: 'write', before: { by: 3, draw: cat } } } };
/** Sent; waiting for the others. */
export const Loading: Story = { args: { v: { ...base, sent: true, ready: 3 } } };
/** The previous player sent nothing in time: an empty page arrives. */
export const Error: Story = { args: { v: { ...base, before: { by: 3, text: '' } } } };
/** The film at the end. */
export const Film: Story = { args: { v: { phase: 'show', step: 4, steps: 4, left: 3, gone: [false, false, false, false], chain: 0, chains: 4, film: [{ by: 0, text: 'Кіт грає на бандурі' }, { by: 1, draw: cat }, { by: 2, text: 'Риба з гітарою' }] } } };
export const Phone: Story = { parameters: { viewport: { defaultViewport: 'mobile1' } } };
/** The clip at the end of the game: each chain again, drawings drawn line by line, guesses typed in. */
export const Clip: Story = { render: () => <div className="party-end panel"><Reel names={['Оксана', 'Тарас', 'Іра', 'Олег']} chains={[[{ by: 0, text: 'Кіт грає на бандурі' }, { by: 1, draw: cat }, { by: 2, text: 'Риба з гітарою' }, { by: 3, draw: cat }], [{ by: 1, text: 'Бармен танцює' }, { by: 2, draw: [] }, { by: 3, text: '' }]]} /></div> };
