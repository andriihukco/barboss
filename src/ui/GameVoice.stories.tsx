import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { GameContext, type GameLink, type Reach } from './gameLink';
import { GameVoice } from './GameVoice';
import './games.css';

/** A voice that only remembers what was pressed: no microphone, no server. */
function Fake({ reach, children, start = {} }: { reach: Reach[]; children: React.ReactNode; start?: Partial<GameLink> }) {
  const [mic, setMic] = useState(start.mic ?? false), [ear, setEar] = useState(start.ear ?? true), [muted, setMuted] = useState<string[]>([]), [vol, setVol] = useState<Record<string, number>>({});
  const link: GameLink = { me: { name: 'Оксана' }, mic, ear, onMic: () => setMic((v) => !v), onEar: () => setEar((v) => !v), person: (id) => ({ reach: reach[Number(id)] ?? 'near', vol: vol[id] ?? 1, mute: muted.includes(id) }), onVol: (id, _n, v) => setVol((o) => ({ ...o, [id]: v })), onMute: (id, _n, on) => setMuted((o) => (on ? [...o, id] : o.filter((x) => x !== id))) };
  return <GameContext value={link}><div className="game" style={{ position: 'fixed' }}><header className="game-top"><span /><h2 className="game-title">Дурак</h2><div className="game-tools">{children}</div></header></div></GameContext>;
}
const people = [{ id: '0', name: 'Тарас' }, { id: '1', name: 'Ірина' }, { id: '2', name: 'Богдан' }];
const meta = { title: 'Ігри/Голос у грі', component: GameVoice, args: { people }, render: (a) => <Fake reach={['near', 'far', 'away']}><GameVoice {...a} /></Fake> } satisfies Meta<typeof GameVoice>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Press the third key to see the players: one can be heard, one is too far, one is in another hall. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
// no Loading: the keys answer at once; the wait for the browser's permission is shown by MicGate
/** The sound is off and the microphone too: both keys are crossed out. */
export const Error: Story = { render: (a) => <Fake reach={['away', 'away', 'away']} start={{ ear: false }}><GameVoice {...a} /></Fake> };
/** A game alone or against the computer: only the two own keys. */
export const Empty: Story = { args: { people: [] } };
