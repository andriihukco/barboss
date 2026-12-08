import type { Meta, StoryObj } from '@storybook/react-vite';
import { OrderTicket } from './OrderTicket';

const meta = { title: 'Бар/Замовлення в черзі', component: OrderTicket, decorators: [(S) => <div style={{ position: 'relative', height: 320 }}><S /></div>], args: { drink: 'Три вишні', price: 95, place: 1, by: 'Оксана', onCancel: () => undefined } } satisfies Meta<typeof OrderTicket>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { place: undefined, by: undefined } };
// no Error: a refused order leaves the screen and the reason comes as a toast
export const InLine: Story = { args: { place: 3 } };
