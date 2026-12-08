import type { Meta, StoryObj } from '@storybook/react-vite';
import { COCKTAILS, DRINKS } from '../game/content';
import { Shift } from './Modals';

const no = () => undefined;
const orders = [{ simId: 'npc1', name: 'Богдан', drink: COCKTAILS[0], id: 'a1' }, { simId: 'npc2', name: 'Оксана', drink: COCKTAILS[1], id: 'a2' }];
const meta = { title: 'Бар/Зміна', component: Shift, decorators: [(S) => <div style={{ position: 'relative', height: 640 }}><S /></div>], args: { orders, onShake: no, onServe: no, onClose: no } } satisfies Meta<typeof Shift>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** Nobody has ordered yet. */
export const Loading: Story = { args: { orders: [] } };
// no Error: the mix is judged by the server after serving; a wrong one is only told to the player in the toast
/** A beer order: one choice, the right tap. */
export const SimpleOrder: Story = { args: { orders: [{ simId: 'npc3', name: 'Леся', drink: DRINKS.find((d) => d.kind === 'beer')!, id: 'a3' }] } };
