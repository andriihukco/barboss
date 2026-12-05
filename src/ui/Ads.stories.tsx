import type { Meta, StoryObj } from '@storybook/react-vite';
import { HOUSE_ADS, type Ad } from '../game/content';
import { AdView, BidForm } from './Ads';

/** Answers the cabinet's requests without a server. */
const answer = (reply: () => Promise<Response>) => () => { const real = window.fetch; window.fetch = (url, init) => (String(url).startsWith('/api/') ? reply() : real(url, init)); return () => { window.fetch = real; }; };
const mine = [
  { id: 'a', slot: 3, title: 'Турнір у п’ятницю', amount: 300, status: 'live', note: '', created_at: '2026-12-01T10:00:00Z', ends_at: '2026-12-05T10:00:00Z', views: 120, opens: 31, clicks: 9 },
  { id: 'b', slot: 2, title: 'Живий концерт', amount: 180, status: 'pending', note: '', created_at: '2026-12-02T10:00:00Z', ends_at: null, views: 0, opens: 0, clicks: 0 },
];
const ok = answer(() => Promise.resolve(Response.json(mine)));

const meta = { title: 'Реклама/Кабінет', component: BidForm, args: { ads: HOUSE_ADS.map((a) => ({ ...a, next_bid: 200 })), slot: 3, fresh: true, onClose: () => undefined, say: () => undefined }, beforeEach: ok } satisfies Meta<typeof BidForm>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { fresh: false }, beforeEach: answer(() => new Promise(() => undefined)) };
export const Error: Story = { args: { fresh: false }, beforeEach: answer(() => Promise.resolve(Response.json({ error: 'offline' }, { status: 500 }))) };
/** The advertiser already holds places: the cabinet lists them, with where each one is on its way. */
export const MyAds: Story = { args: { fresh: false } };

const withFrames: Ad = { ...HOUSE_ADS[2], title: 'Турнір у п’ятницю', subtitle: 'Початок о 20:00', details: 'Реєстрація за столом біля бару. Призовий фонд 5000 ₴, вхід вільний.\nПриходьте компанією.', link_url: 'https://example.com/tournament', frames: [{ title: 'Призи', subtitle: 'Три місця' }, { title: 'Правила', subtitle: 'Коротко' }] };
/** What a guest sees when they click an ad on the wall: its pictures, text and link. */
export const OpenedAd: StoryObj<typeof AdView> = { render: () => <AdView ad={withFrames} onBid={() => undefined} onClose={() => undefined} /> };
