import type { Meta, StoryObj } from '@storybook/react-vite';
import HowToLoader from './HowToLoader';

// The sheet itself is shown in GameHelp.stories; this one only loads the text of a game by its name.
// no Loading: the help of one game is a few lines; the game screen shows nothing until it arrives, which is a moment.
// no Error: a game without help shows nothing and has no «Як грати» key.
const meta = { title: 'Ігри/Як грати (за назвою гри)', component: HowToLoader, decorators: [(S) => <div className="game" style={{ minHeight: 480, position: 'relative' }}><S /></div>], args: { game: 'quiz', title: 'Своя гра', onClose: () => undefined } } satisfies Meta<typeof HowToLoader>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
