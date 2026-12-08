import type { Meta, StoryObj } from '@storybook/react-vite';
import { Preview } from './Preview';
import './launcher.css';

const meta = {
  title: 'Ігри/Картинка гри', component: Preview, args: { game: 'chess' },
  decorators: [(Story) => <div style={{ width: 180, background: '#23150f', padding: 10 }}><Story /></div>],
} satisfies Meta<typeof Preview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
// no Hover: a picture with nothing to press; the tile around it reacts
// no Active: a picture with nothing to press
// no Loading: the launcher shows an empty frame while this module arrives
// no Error: it draws fixed positions and asks the server for nothing
export const Pool: Story = { args: { game: 'pool' } };
export const Sea: Story = { args: { game: 'sea' } };
export const Durak: Story = { args: { game: 'durak' } };
