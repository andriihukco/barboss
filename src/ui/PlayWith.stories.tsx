import type { Meta, StoryObj } from '@storybook/react-vite';
import { PlayWith } from './PlayWith';

const no = () => undefined;
const meta = { title: 'Ігри/Грати з гравцем', component: PlayWith, parameters: { layout: 'fullscreen' }, args: { name: 'Оксана', real: true, onMatch: no, onDuel: no, onClose: no }, decorators: [(Story) => <div style={{ position: 'fixed', inset: 0 }}><Story /></div>] } satisfies Meta<typeof PlayWith>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Somebody clicked a real player: the games for two, then the quick duels. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** A computer guest: only the duels, which it can play. */
export const ComputerGuest: Story = { args: { name: 'Гість', real: false } };
// no Loading: the games are known at once; a tile says «Запускаю…» once picked, and the invitation goes out at that moment.
// no Error: nothing can fail while choosing; a game that cannot start is told by the game's own screen.
export const Phone: Story = { parameters: { viewport: { defaultViewport: 'mobile1' } } };
