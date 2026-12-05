import type { Meta, StoryObj } from '@storybook/react-vite';
import { SongRibbon } from './SongRibbon';

const meta = { title: 'Караоке/Стрічка співака', component: SongRibbon, args: { name: 'Оксана', title: 'Believer', artist: 'Imagine Dragons', count: 3 }, decorators: [(S) => <div style={{ position: 'relative', height: 420, background: 'linear-gradient(160deg,#123a99,#0b1a45)' }}><S /></div>] } satisfies Meta<typeof SongRibbon>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
// no Hover: the ribbon is a picture over the game and takes no clicks.
// no Active: same, nothing to press.
export const Loading: Story = { args: { count: 2 } };
// no Error: it only shows what the server said is playing; there is nothing that can fail here.
/** The song has begun: no count, the ribbon stays a few seconds more. */
export const Started: Story = { args: { count: 0 } };
