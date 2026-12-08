import type { Meta, StoryObj } from '@storybook/react-vite';
import { COCKTAILS, DRINKS } from '../game/content';
import { Shift } from './Shift';

const no = () => undefined;
const orders = [{ key: 'a1', name: 'Богдан', drink: COCKTAILS[0] }, { key: 'a2', name: 'Оксана', drink: COCKTAILS[1] }];
const meta = { title: 'Бар/Зміна', component: Shift, decorators: [(S) => <div style={{ position: 'relative', height: 640 }}><S /></div>], args: { orders, onShake: no, onServe: no, onClose: no } } satisfies Meta<typeof Shift>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** Nobody has ordered yet. The wait for the server's verdict shows on the last step, on «Подати». */
export const Loading: Story = { args: { orders: [], busy: true } };
export const Error: Story = { args: { note: 'Рецепт не той. Змішайте ще раз', attempt: 1 } };
/** A beer order: one choice and one pour. */
export const SimpleOrder: Story = { args: { orders: [{ key: 'a3', name: 'Леся', drink: DRINKS.find((d) => d.kind === 'beer')! }] } };
