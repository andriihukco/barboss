import type { Meta, StoryObj } from '@storybook/react-vite';
import { howTo } from '../game/howto';
import { HowToSheet, LeaveConfirm } from './GameHelp';

// no Loading: the help is written down in the app and opens at once, nothing is fetched.
// no Error: there is nothing that can fail; a game with no help simply has no «Як грати» key.
const meta = { title: 'Ігри/Як грати', component: HowToSheet, decorators: [(S) => <div className="game" style={{ minHeight: 480, position: 'relative' }}><S /></div>], args: { title: 'Шахи', guide: howTo('chess')!, onClose: () => undefined } } satisfies Meta<typeof HowToSheet>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** A solo game stands still while the help is open. */
export const Paused: Story = { args: { title: 'Пінбол', guide: howTo('pinball')!, paused: true } };
/** Narrow and short screen: the sheet scrolls inside itself. */
export const Long: Story = { args: { title: 'Своя гра', guide: howTo('quiz')! }, parameters: { viewport: { defaultViewport: 'mobile1' } } };
export const Leave: Story = { render: () => <div className="game" style={{ minHeight: 360, position: 'relative' }}><LeaveConfirm note="Вихід зараховується як поразка: суперник виграє." onStay={() => undefined} onLeave={() => undefined} /></div> };
