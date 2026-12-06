import type { Meta, StoryObj } from '@storybook/react-vite';
import { RoomNav, RoomStatus } from './RoomNav';

// no Loading: the list is fixed data.
// no Error: nothing is requested; walking to a room is handled by the scene.
const meta = { title: 'Меню/Кімнати', component: RoomNav, parameters: { layout: 'fullscreen' }, args: { currentRoom: null, onRoomSelect: () => undefined, onClose: () => undefined } } satisfies Meta<typeof RoomNav>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Current: Story = { args: { currentRoom: 'playroom' } };
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Status: StoryObj<typeof RoomStatus> = { render: () => <div style={{ position: 'relative', height: 80 }}><RoomStatus currentRoom="kitchen" onOpenNav={() => undefined} /></div> };
