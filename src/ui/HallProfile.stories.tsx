import type { Meta, StoryObj } from '@storybook/react-vite';
import { HallProfile } from './HallProfile';

const meta = { title: 'Зал слави/Кнопка профілю', component: HallProfile, args: { nick: 'Олексій_77', onOpen: () => undefined }, decorators: [(S) => <div style={{ position: 'relative', height: 200, background: '#6d7480' }}><S /></div>] } satisfies Meta<typeof HallProfile>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Standing in front of a portrait. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The card is on its way. */
export const Loading: Story = { args: { loading: true } };
/** A very long nickname still fits on one line. */
export const Error: Story = { args: { nick: 'Дуже_довгий_нікнейм_гравця' } };
