import type { Meta, StoryObj } from '@storybook/react-vite';
import { MiniGameUI } from './MiniGameUI';

const meta = { title: 'Ігри/Міні-ігри', component: MiniGameUI, args: { gameType: 'washing', onClose: () => undefined } } satisfies Meta<typeof MiniGameUI>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Cocktail: Story = { args: { gameType: 'cocktail' } };
export const Chess: Story = { args: { gameType: 'chess' } };
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
// no Loading: the games run in the browser and fetch nothing
// no Error: no game type means nothing is drawn, and the games have no failing step
