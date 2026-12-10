import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bar, Chip, IconButton } from './RaidKit';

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
