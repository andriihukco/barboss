import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_STATS } from '../game/ranks';
import type { PastGuest } from '../net/store';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { leftEdge } from '../game/layout';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import type { Book } from '../game/guestbook';
import { InfoBoard, type BookApi } from './InfoBoard';
import type { PlanState } from './plan';

const plan = (stage: number): PlanState => ({ stage, left: leftEdge(stage), people: [{ x: 3.2, z: 1.9, name: 'Я', kind: 'me' }, { x: 0, z: -3.8, name: 'Пилип', kind: 'staff' }, { x: -1.3, z: 2.4, name: 'Оксана', kind: 'player' }, { x: -4.6, z: 4.4, name: 'Левко', kind: 'guest' }] });
const small = plan(0), full = plan(3);
const entries: Book['entries'] = [
  { nick: 'Оксана', scale: 'star', rating: 5, note: 'Три вишні за рецептом, караоке до ранку.', at: '2026-12-01T20:10:00Z', me: false },
  { nick: 'Левко', scale: 'star', rating: 3, note: '', at: '2026-11-28T18:00:00Z', me: false },
];
const book = (mine: Book['mine'] = null): Book => ({ count: entries.length, avg: 4, entries, mine });
/** A stand-in for the server: remembers what was saved. */
const fake = (start: Book = book(), wait = 0): BookApi => {
  let now = start;
  const done = (b: Book) => new Promise<Book>((ok) => setTimeout(() => ok(b), wait));
  return {
    load: () => done(now),
    save: (scale, rating, note) => { now = { ...now, count: now.count + 1, mine: { scale, rating, note } }; return done(now); },
    remove: () => { now = { ...now, mine: null }; return done(now); },
  };
};
/** Opens a tab and waits until the leaf has landed. */
const open = async (root: HTMLElement, tab: string) => { await userEvent.click(within(root).getByRole('button', { name: new RegExp(`^${tab}$`) })); await waitFor(() => expect(root.querySelector('.book-flap')).toBeNull(), { timeout: 3000 }); };

const meta = { title: 'Зала/Куточок споживача', component: InfoBoard, args: { read: (): PlanState | null => small, onClose: () => undefined, api: fake() } } satisfies Meta<typeof InfoBoard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Grown: Story = { args: { read: () => full } };
export const MapPage: Story = { play: async ({ canvasElement }) => { await open(canvasElement, 'План зали'); await expect(await within(canvasElement).findByRole('img', { name: /План зали згори/ })).toBeInTheDocument(); } };
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Kyiv' }), earlier = '2026-11-28';
const guest = (nick: string, day: string, aura: number, vip = false): PastGuest => ({ nick, day, aura, vip, at: `${day}T19:30:00Z`, look: { ...DEFAULT_APPEARANCE, name: nick } });
const demo = { past: [guest('Оксана_7', today, 14, true), guest('Тарас', today, 3), guest('A', today, 120), guest('M', earlier, 0), guest('Юлька', earlier, 8)], mine: { ...EMPTY_STATS, since: '2026-11-01T00:00:00Z', days: 9, visits: 21, acts: { cocktail: 12, floor_upper: 1, match_played: 4 }, aura: 14 } };
/** The server is not there in a story, so the map shows its "could not load" state with the way to retry. */
export const Where: Story = { play: async ({ canvasElement }) => { await open(canvasElement, 'Звідки'); await expect(await within(canvasElement).findByText('Звідки гравці')).toBeInTheDocument(); await expect(await within(canvasElement).findByRole('button', { name: 'Спробувати ще раз' })).toBeInTheDocument(); } };
export const Guests: Story = { args: { demo, onProfile: () => undefined }, play: async ({ canvasElement }) => { await open(canvasElement, 'Гості'); await expect(await within(canvasElement).findByText('Сьогодні')).toBeInTheDocument(); } };
export const Guide: Story = { args: { demo }, play: async ({ canvasElement }) => { await open(canvasElement, 'Довідник'); await expect(await within(canvasElement).findByText('Аура: мінус')).toBeInTheDocument(); } };
export const AddToScreen: Story = { play: async ({ canvasElement }) => { await open(canvasElement, 'На екран'); await expect(await within(canvasElement).findByRole('heading', { name: 'Додати на екран' })).toBeInTheDocument(); } };
export const Contacts: Story = { play: async ({ canvasElement }) => { await open(canvasElement, 'Контакти'); } };
export const Mechanics: Story = { play: async ({ canvasElement }) => { await open(canvasElement, 'Механіка'); await expect(await within(canvasElement).findByText('Погодуй кота')).toBeInTheDocument(); } };
/** The next button turns the page, and the new tab is lit once the leaf has landed. */
export const TurnPage: Story = { play: async ({ canvasElement }) => { const c = within(canvasElement); await userEvent.click(c.getByRole('button', { name: 'Наступна сторінка' })); await expect(await c.findByRole('heading', { name: 'Правила' }, { timeout: 2000 })).toBeInTheDocument(); } };
export const Guestbook: Story = { play: async ({ canvasElement }) => { await open(canvasElement, 'Відгуки'); await expect(await within(canvasElement).findByText('Оксана')).toBeInTheDocument(); } };
/** Rate in stars, write and send: the entry appears with a "ви" tag. */
export const GuestbookWrite: Story = { play: async ({ canvasElement }) => {
  const c = within(canvasElement); await open(canvasElement, 'Відгуки'); await c.findByText('Оксана');
  await userEvent.click(c.getByRole('radio', { name: /4 з 5/ }));
  await userEvent.type(c.getByRole('textbox'), 'Затишно й смачно'); await userEvent.click(c.getByRole('button', { name: 'Залишити відгук' }));
  await expect(await c.findByText('Відгук збережено')).toBeInTheDocument();
} };
export const GuestbookEmpty: Story = { args: { api: fake({ count: 0, avg: 0, entries: [], mine: null }) }, play: async ({ canvasElement }) => { await open(canvasElement, 'Відгуки'); await expect(await within(canvasElement).findByText(/Відгуків ще немає/)).toBeInTheDocument(); } };
export const GuestbookMine: Story = { args: { api: fake(book({ scale: 'star', rating: 4, note: 'Гостро' })) }, play: async ({ canvasElement }) => { await open(canvasElement, 'Відгуки'); await expect(await within(canvasElement).findByRole('button', { name: 'Оновити відгук' })).toBeInTheDocument(); } };
export const Loading: Story = { args: { api: fake(book(), 60000) }, play: async ({ canvasElement }) => { await open(canvasElement, 'Відгуки'); await expect(within(canvasElement).getByText('Відкриваємо книгу…')).toBeInTheDocument(); } };
export const GuestbookError: Story = { args: { api: { load: () => Promise.reject(new globalThis.Error('x')), save: () => Promise.reject(new globalThis.Error('x')), remove: () => Promise.reject(new globalThis.Error('x')) } }, play: async ({ canvasElement }) => { await open(canvasElement, 'Відгуки'); await expect(await within(canvasElement).findByRole('alert')).toBeInTheDocument(); } };
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Error: Story = { args: { read: () => null } };
