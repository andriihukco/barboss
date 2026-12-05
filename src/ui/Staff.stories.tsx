import type { Meta, StoryObj } from '@storybook/react-vite';
import { StaffDoor } from './Staff';

const meta = { title: 'Вхід/Службовий вхід', component: StaffDoor, args: { onClose: () => undefined, onIn: () => undefined } } satisfies Meta<typeof StaffDoor>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
// no Loading: the check starts only after the fourth key and the real server answers it; the slots show "Перевіряю…" for that moment.
// no Error: a wrong code comes from the server, which a story does not have; the shake and the red text are driven by that answer.
