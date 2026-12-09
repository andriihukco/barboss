import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import type { Profile } from '../net/store';
import { DrinkMenu } from './DrinkMenu';

const no = () => undefined;
const profile: Profile = { ...EMPTY_PROFILE_DETAILS, welcomed: true, adult: true, wallet: 180, cigarettes: 0, snack: 0, coffee: 0, pet_food: 0, bag: { 'secret-zoriana-nich': 1 }, stars: 3, finds: { 'star-cherry': 2, 'silver-mint': 1, 'night-lime': 1 }, appearance: DEFAULT_APPEARANCE, nick: 'Оксана', aura: 3, owned: [] };
const meta = { title: 'Бар/Меню бару', component: DrinkMenu, decorators: [(S) => <div style={{ position: 'fixed', inset: 0 }}><S /></div>], args: { profile, busy: false, title: 'Меню бару', guests: 2, onBuy: no, onRound: no, onBrew: no, onClose: no } } satisfies Meta<typeof DrinkMenu>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Taps the first button that holds each text, in order, waiting for React between taps. */
const tap = (...texts: string[]): NonNullable<Story['play']> => async ({ canvasElement }) => {
  for (const text of texts) {
    [...canvasElement.querySelectorAll('button')].find((b) => b.textContent?.includes(text))?.click();
    await new Promise((done) => setTimeout(done, 50));
  }
};

/** Just opened (also the empty order): nothing is chosen, so nothing can be spent by accident. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } }, play: tap('Три вишні') };
export const Active: Story = { parameters: { pseudo: { active: true } }, play: tap('Три вишні') };
/** A purchase is on its way: the list and the order button wait. */
export const Loading: Story = { args: { busy: true }, play: tap() };
/** Not enough money: each line and the button say how much is missing. A failed server order is told by the app's toast. */
export const Error: Story = { args: { profile: { ...profile, wallet: 20, stars: 0 } }, play: tap('Три вишні') };
/** A drink is chosen. Success closes the menu, so it has no picture here. */
export const Chosen: Story = { play: tap('Київський мул') };
/** One for everybody nearby: every price is times three. */
export const Round: Story = { args: { profile: { ...profile, wallet: 600 } }, play: tap('Раунд на 3', 'Три вишні') };
/** Buying for one other guest: no round and no secret cocktails. */
export const Treat: Story = { args: { title: 'Чим пригостити?', guests: 0, onRound: undefined, onBrew: undefined }, play: tap('Лате') };
/** A secret cocktail with enough stars: brewed, not bought. After brewing the line counts it in the inventory. */
export const SecretReady: Story = { play: tap('Таємні', 'Зоряна ніч') };
/** A secret cocktail one star short. */
export const SecretShort: Story = { args: { profile: { ...profile, stars: 2 } }, play: tap('Таємні', 'Срібний туман') };
/** The pump is broken: every beer is greyed out and says why; the rest of the card works as before. */
export const NoBeer: Story = { args: { dry: true }, play: tap('Пиво') };
/** Nothing found in Задзеркалля yet: the secret section stays hidden. */
export const Empty: Story = { args: { profile: { ...profile, finds: {}, bag: {} } } };
