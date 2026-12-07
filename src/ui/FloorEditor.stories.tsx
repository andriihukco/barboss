import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_LAYOUTS } from '../game/floor-designs';
import { DEFAULT_INTERIOR_CONFIG } from '../game/interior-style';
import { ROOM_BANNED, STARTER } from '../game/room';
import { FloorEditor } from './FloorEditor';

const meta = {
  title: 'Кімната/Редактор поверху', component: FloorEditor,
  args: { floor: 'upper', title: 'Тихий куток', layout: STARTER, style: DEFAULT_INTERIOR_CONFIG.floors.upper, reset: DEFAULT_LAYOUTS.upper, allow: (m: string) => !ROOM_BANNED.has(m), onLayout: () => undefined, onStyle: () => undefined },
} satisfies Meta<typeof FloorEditor>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
// no Loading: the editor works on a drawing it is given, and never waits for anything
/** The room is full: adding is switched off and says why. */
export const Error: Story = { args: { maxProps: STARTER.props.length } };
