import type { Meta, StoryObj } from '@storybook/react-vite';
import { LinkNotice } from './LinkNotice';

const meta = { title: 'Зала/Зв’язок', component: LinkNotice, args: { state: 'lost', onRetry: () => undefined, onReload: () => undefined }, decorators: [(S) => <div style={{ position: 'relative', height: 220 }}><S /></div>] } satisfies Meta<typeof LinkNotice>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The line is down; the game is already trying to come back. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** «Повернутися» was pressed: the answer is there at once, the result follows. */
export const Loading: Story = { play: async ({ canvasElement }) => { canvasElement.querySelector('button')?.click(); } };
/** The session is over: waiting will not help, the page has to be opened again. */
export const Error: Story = { args: { state: 'expired' } };
export const Offline: Story = { args: { state: 'offline' } };
export const Success: Story = { args: { state: 'back' } };
export const Blocked: Story = { args: { state: 'blocked' } };
