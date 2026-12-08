import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modal } from './Modals';

const meta = { title: 'Основа/Вікно', component: Modal, decorators: [(S) => <div style={{ position: 'relative', height: 480 }}><S /></div>], args: { title: 'Меню бару', onClose: () => undefined, children: <p className="py-6 text-center font-bold">Вміст вікна</p> } } satisfies Meta<typeof Modal>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
// no Loading: the frame has no data of its own
// no Error: whatever is inside says what went wrong
export const Side: Story = { args: { side: true } };
