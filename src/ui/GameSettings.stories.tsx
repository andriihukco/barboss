import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { MATCHES } from '../game/games';
import { GameSettings } from './GameSettings';

// no Loading: the choices are written down in the app, nothing is fetched.
// no Error: every value comes from the list of the game and anything else falls back to the default.
const chess = MATCHES.chess.settings!;
/** Keeps the choice, so the stories can be clicked. */
const Live = (p: React.ComponentProps<typeof GameSettings>) => { const [v, set] = useState(p.value); return <GameSettings {...p} value={v} onChange={(id, x) => set((o) => ({ ...o, [id]: x }))} />; };
const meta = { title: 'Ігри/Налаштування', component: GameSettings, render: (a) => <div className="panel p-4 text-wood"><Live {...a} /></div>, args: { settings: chess, value: { variant: 'classic', clock: '120' }, onChange: () => undefined } } satisfies Meta<typeof GameSettings>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** Something is not the default: the key that puts everything back appears. */
export const Changed: Story = { args: { value: { variant: 'fischer', clock: '30' } } };
/** What people who do not choose see. */
export const ReadOnly: Story = { args: { readOnly: true, value: { variant: 'fischer', clock: '120' } } };
export const OnDark: Story = { args: { tone: 'dark' }, render: (a) => <div className="p-4" style={{ background: '#23150f' }}><Live {...a} /></div> };
