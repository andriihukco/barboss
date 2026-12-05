import type { Meta, StoryObj } from '@storybook/react-vite';
import { Piano } from './Piano';

const meta = { title: 'Музика/Рояль', component: Piano, decorators: [(S) => <div style={{ position: 'relative', height: 760 }}><S /></div>], args: { onClose: () => undefined } } satisfies Meta<typeof Piano>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The first note of a song is lit and the screen waits for it. */
/** Free play: only the board across the top is drawn, over the scene. */
export const Playing: Story = { args: { initial: { song: 'ode', mode: 'free', playing: true } } };
export const Listening: Story = { args: { initial: { song: 'ode', mode: 'free', playing: true } } };
/** The browser cannot make sound. */
export const Error: Story = { args: { error: 'Звук недоступний у цьому браузері' } };
// no Loading: the sound is made in the browser from waves, there is nothing to wait for
