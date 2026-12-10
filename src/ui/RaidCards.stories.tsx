import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EmptyCard, PlayerCard } from './RaidCards';

const no = () => undefined;
const Grid = ({ children }: { children: React.ReactNode }) => <ul className="raid-cards" style={{ width: 360, padding: 12, background: '#faf8f5', listStyle: 'none' }}>{children}</ul>;
const meta = { title: 'Задзеркалля/Картки гравців', component: PlayerCard, decorators: [(S) => <Grid><S /></Grid>], args: { nick: 'Марта', look: DEFAULT_APPEARANCE, ready: true, you: true } } satisfies Meta<typeof PlayerCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A ready member: the green frame and the word «Готовий». */
export const Default: Story = {};
export const Hover: Story = { args: { ready: false, onKick: no }, parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { ready: false, onKick: no }, parameters: { pseudo: { active: true } } };
// no Loading: a card shows what the server already said; a pending press is shown on the main button
/** Not ready: a clock and «Не готовий», no green frame. */
export const Error: Story = { args: { ready: false } };
export const Leader: Story = { args: { lead: true, you: false, nick: 'Орест' } };
/** The leader can send a member away. */
export const WithKick: Story = { args: { ready: false, you: false, onKick: no } };
/** No look yet: a placeholder instead of a face. */
export const NoFace: Story = { args: { look: undefined } };
export const Open: StoryObj<typeof EmptyCard> = { render: () => <Grid><EmptyCard onAsk={no} /><EmptyCard /></Grid> };
export const OpenBusy: StoryObj<typeof EmptyCard> = { render: () => <Grid><EmptyCard onAsk={no} busy /></Grid> };
