import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bar, Chip, IconButton, KillFeed, Slot } from './RaidKit';

const no = () => undefined;
const Stage = ({ children }: { children: React.ReactNode }) => <div style={{ background: '#6d7480', padding: 24, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>{children}</div>;
const meta = { title: 'Задзеркалля/Примітиви', component: IconButton, decorators: [(S) => <Stage><S /></Stage>], args: { icon: 'medkit', label: 'Аптечка', onClick: no, keyHint: 'Q' } } satisfies Meta<typeof IconButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The press is taken and the server has not answered: the icon turns into a spinner, a second press does nothing. */
export const Loading: Story = { args: { busy: true } };
/** The danger tone: for an action that cannot be undone, like leaving the team. */
export const Error: Story = { args: { tone: 'danger', icon: 'close', label: 'Вийти з команди', keyHint: undefined } };
/** Nothing to use: the label stays, the button is dimmed and cannot be pressed. */
export const Disabled: Story = { args: { disabled: true, label: 'Аптечка, немає' } };
export const Primary: Story = { args: { tone: 'primary', icon: 'retry', label: 'Ще раз', keyHint: undefined } };
export const IconOnly: Story = { args: { label: undefined, aria: 'Закрити', icon: 'close', keyHint: undefined } };

export const Bars: StoryObj<typeof Bar> = { render: () => <Stage><Bar value={100} max={100} icon="heart" label="Здоров’я" /><Bar value={18} max={100} icon="heart" label="Здоров’я" low /><Bar value={40} max={100} icon="shield" label="Броня" tone="armor" /><Bar value={0} max={100} icon="heart" label="Здоров’я" /></Stage> };
export const Chips: StoryObj<typeof Chip> = { render: () => <Stage><Chip icon="clock" label="Лишилось часу">9:12</Chip><Chip icon="scrap" label="Уламки">14</Chip><Chip icon="target" label="Вбито">3</Chip></Stage> };

type SlotStory = StoryObj<typeof Slot>;
const slot = (over: Partial<Parameters<typeof Slot>[0]> = {}) => <Slot icon="medkit" label="Аптечка, лишилось 2" value="×2" keyHint="Q" onClick={no} {...over} />;
/** A slot of the bottom row: icon, count, key. */
export const SlotDefault: SlotStory = { render: () => <Stage>{slot()}</Stage> };
export const SlotHover: SlotStory = { parameters: { pseudo: { hover: true } }, render: () => <Stage>{slot()}</Stage> };
export const SlotActive: SlotStory = { parameters: { pseudo: { active: true } }, render: () => <Stage>{slot()}</Stage> };
/** Healing: the icon is a spinner and the note says so. */
export const SlotBusy: SlotStory = { render: () => <Stage>{slot({ busy: true, note: 'Лікування' })}</Stage> };
/** The magazine is empty and there is a spare: this is what to press now. */
export const SlotNeeded: SlotStory = { render: () => <Stage>{slot({ icon: 'pistol', value: <>0<small>/12</small></>, note: '+24', keyHint: 'R', needed: true, label: 'Пістолет: 0 з 12, запас 24. Перезарядити' })}</Stage> };
/** Nothing to use: greyed, and the note says what is missing. */
export const SlotDisabled: SlotStory = { render: () => <Stage>{slot({ disabled: true, value: '×0', note: 'Немає', label: 'Аптечка, лишилось 0. Немає' })}</Stage> };

const feed = [{ id: '1', killer: 'Марта', victim: 'Бот Ярема', by: 'pistol' as const }, { id: '2', killer: 'Орест', victim: 'Бот Єва', by: 'shotgun' as const }, { id: '3', killer: 'Ви', victim: 'Марта', by: 'bomb' as const, you: true }];
const nature = [{ id: '4', victim: 'Бот Ґаля', by: 'storm' as const }, { id: '5', victim: 'Орест', by: 'monster' as const, you: true }];
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 420, height: 260, background: '#6d7480' }}>{children}</div>;
/** Who fell, newest at the bottom; the player's own row is ringed and says «ви». */
export const Feed: StoryObj<typeof KillFeed> = { render: () => <Frame><KillFeed items={feed} /></Frame> };
// no Feed Loading/Error: it shows what already happened, nothing is awaited
/** Nobody has fallen yet: the feed draws nothing. */
export const FeedEmpty: StoryObj<typeof KillFeed> = { render: () => <Frame><KillFeed items={[]} /><p style={{ padding: 12 }}>(порожньо)</p></Frame> };
/** The storm and monsters have no killer: the cause and the name. */
export const FeedNature: StoryObj<typeof KillFeed> = { render: () => <Frame><KillFeed items={nature} /></Frame> };
