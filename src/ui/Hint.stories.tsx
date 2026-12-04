import type { Meta, StoryObj } from '@storybook/react-vite';
import { Hint } from './Hint';

// no Loading: the text comes with the thing itself.
// no Error: nothing is requested.
const meta = { title: 'Гра/Підказка', component: Hint, args: { text: 'Грати', touch: false, onAct: () => undefined }, decorators: [(S) => <div style={{ '--hint': 'translate(140px, 60px)', position: 'relative', height: 120 } as React.CSSProperties}><S /></div>] } satisfies Meta<typeof Hint>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Touch: Story = { args: { touch: true } };
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
