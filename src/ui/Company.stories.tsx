import { inBar } from './testing/inBar';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Screen } from '../game/company/screen';
import Company from './Company';
import './party.css';

const names = ['Оксана', 'Тарас', 'Іра', 'Олег'], gone = [false, false, false, false];
const of = (s: Partial<Screen>): Screen => ({ title: '', say: '', left: 42, turn: null, gone, over: false, ...s });
const words = ['маяк', 'кіт', 'міст', 'сніг', 'ліс', 'ключ', 'парк', 'дим', 'ріка', 'сіль', 'замок', 'перо', 'квиток', 'вежа', 'корона', 'вітер', 'келих', 'лампа', 'острів', 'сова', 'барабан', 'мапа', 'яблуко', 'поїзд', 'хмара'];
const codes = of({ title: 'Лишилося: Червоні 8, Сині 7', say: 'Червоні відгадують: «море», 2', teams: [0, 1, 0, 1], grid: { cols: 5, cells: words.map((text, i) => ({ id: String(i), text, can: i !== 0 && i !== 2, open: i === 0 || i === 2, tone: i === 0 ? 'a' as const : i === 2 ? 'plain' as const : undefined, mark: i === 0 ? 'Червоні' : i === 2 ? 'нічиє' : undefined })) }, actions: [{ do: 'stop', label: 'Досить, передати хід' }], feed: [{ by: 1, text: 'Підказка: море, 2' }] });

const meta = { title: 'Ігри/Гра для компанії', component: Company, parameters: { layout: 'fullscreen' }, args: { v: codes, seat: 0, names, onMove: () => undefined }, decorators: [inBar, (Story) => <div className="party" style={{ position: 'fixed', inset: 0, padding: 8 }}><Story /></div>] } satisfies Meta<typeof Company>;
export default meta;
type Story = StoryObj<typeof meta>;

/** «Кодові слова»: a guesser's table, two words already open. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** «Скидай»: your turn, with the cards that fit ready to pick. */
export const Active: Story = { args: { v: of({ title: 'Колір: синій ◆', say: 'Покладіть карту того ж кольору чи знака', turn: 0, card: { label: 'Зверху', big: '7 ◆', note: 'У колоді: 61' }, multi: 1, hand: [{ id: '1', text: '7', sign: '●', tone: 'rose', can: true }, { id: '2', text: '+2', sign: '◆', tone: 'blue', can: true }, { id: '3', text: 'Назад', sign: '■', tone: 'green', can: false }, { id: '4', text: 'Колір', sign: '✱', tone: 'any', can: true, wild: true }], actions: [{ do: 'put', label: 'Покласти', primary: true, take: true }, { do: 'draw', label: 'Взяти карту' }] }) } };
/** A move is on its way: everything waits. */
export const Loading: Story = { args: { sending: true } };
/** «Кодові слова»: the captain's clue was refused, and the reason is said. */
export const Error: Story = { args: { v: of({ title: 'Лишилося: Червоні 9, Сині 8', say: 'Це слово зі столу, скажіть інакше', teams: [0, 1, 0, 1], grid: { cols: 5, cells: words.map((text, i) => ({ id: String(i), text, tone: i % 3 === 0 ? 'a' as const : i % 3 === 1 ? 'b' as const : i === 5 ? 'trap' as const : 'plain' as const, mark: i % 3 === 0 ? 'Червоні' : i % 3 === 1 ? 'Сині' : i === 5 ? 'пастка' : 'нічиє' })) }, input: { do: 'clue', label: 'Підказка, наприклад: море 2', button: 'Сказати', max: 30 } }) } };
export const Question: Story = { args: { v: of({ title: 'Запитання 3 з 10', say: 'Оберіть відповідь', teams: [0, 1, 0, 1], teamScore: [15, 20], card: { label: 'Червоні', big: 'Яка найвища вершина України?' }, choices: ['Петрос', 'Говерла', 'Піп Іван', 'Роман-Кош'].map((label, i) => ({ id: String(i), label, can: true })) }) } };
export const Letters: Story = { args: { v: of({ title: 'Слово 1 з 3', say: 'Ваша літера', turn: 0, score: [2, 0, 1, 0], card: { label: 'Спроб лишилося: 6', big: 'М _ Я _' }, grid: { cols: 7, cells: [...'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя'].map((c, i) => ({ id: String(i), text: c.toUpperCase(), open: 'маяо'.includes(c), mark: c === 'о' ? 'ні' : 'мая'.includes(c) ? 'є' : undefined, can: !'маяо'.includes(c) })) }, input: { do: 'say', label: 'Усе слово, якщо знаєте', button: 'Назвати', max: 30 } }) } };
export const Phone: Story = { parameters: { viewport: { defaultViewport: 'mobile1' } } };
