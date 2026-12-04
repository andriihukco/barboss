import type { Meta, StoryObj } from '@storybook/react-vite';
import { leftEdge } from '../game/layout';
import { expect, userEvent, within } from 'storybook/test';
import { InfoBoard } from './InfoBoard';
import type { PlanState } from './plan';

const plan = (stage: number): PlanState => ({ stage, left: leftEdge(stage), people: [{ x: 3.2, z: 1.9, name: 'Я', kind: 'me' }, { x: 0, z: -3.8, name: 'Панас', kind: 'staff' }, { x: -1.3, z: 2.4, name: 'Оксана', kind: 'player' }, { x: -4.6, z: 4.4, name: 'Левко', kind: 'guest' }] });
const small = plan(0), full = plan(3);

const meta = { title: 'Зала/Куточок споживача', component: InfoBoard, args: { read: (): PlanState | null => small, onClose: () => undefined } } satisfies Meta<typeof InfoBoard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Grown: Story = { args: { read: () => full } };
export const MapPage: Story = { play: async ({ canvasElement }) => { await userEvent.click(within(canvasElement).getByText('План зали')); await expect(within(canvasElement).getByRole('img')).toBeInTheDocument(); } };
export const Contacts: Story = { play: async ({ canvasElement }) => { await userEvent.click(within(canvasElement).getByText('Контакти')); } };
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
// no Loading: the plan is read from the running game, nothing is fetched
export const Error: Story = { args: { read: () => null } };
