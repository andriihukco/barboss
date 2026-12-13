import type { Meta, StoryObj } from '@storybook/react-vite';
import { LocalEnd, LocalSeats } from './Local';

// no Loading: two people on one device need no server, nothing is waited for.
// no Error: nothing is sent anywhere, so nothing can fail; a game that cannot be shared by two is not offered.
const meta = { title: 'Ігри/Удвох на одному пристрої', component: LocalEnd, decorators: [(S) => <div className="game" style={{ minHeight: 420, position: 'relative' }}><LocalSeats turn={0} /><S /></div>], args: { winner: 0, onAgain: () => undefined, onClose: () => undefined } } satisfies Meta<typeof LocalEnd>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const SecondWins: Story = { args: { winner: 1 } };
export const Draw: Story = { args: { winner: 'draw' } };
