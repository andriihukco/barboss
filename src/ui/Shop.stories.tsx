import type { Meta, StoryObj } from '@storybook/react-vite';
import { PayPanel, Stepper } from './Shop';

const goods = [{ id: 'kvas', name: 'Квас', note: 'Спрага +40', price: 35 }, { id: 'soda', name: 'Вода з газом', note: 'Спрага +30', price: 25 }];
const meta = { title: 'Гроші/Кошик', component: PayPanel, args: { goods, cart: { kvas: 2, soda: 1 }, wallet: 200, busy: false, onPay: () => undefined, onClear: () => undefined } } satisfies Meta<typeof PayPanel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { busy: true } };
/** The cart costs more than the wallet: the button says how much is missing. */
export const Error: Story = { args: { wallet: 40 } };
/** An empty cart shows a hint and a disabled pay button. */
export const Empty: Story = { args: { cart: {} } };
/** The plus and minus on their own, at the limit of nine. */
export const Steppers: Story = { render: () => <div className="flex gap-3 bg-[#4a2c1d] p-4"><Stepper n={0} name="Квас" onChange={() => undefined} /><Stepper n={4} name="Квас" onChange={() => undefined} /><Stepper n={9} name="Квас" onChange={() => undefined} /></div> };
