import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { EMPTY_STATS, achievements, type PlayerStats } from '../game/ranks';
import { AchievementGrid, AchievementsPage, LevelInfo, Ranks } from './Achievements';

const stats: PlayerStats = { ...EMPTY_STATS, since: '2026-11-01T00:00:00Z', days: 12, visits: 40, friends: 3, aura: 30, acts: { cocktail: 64, song_sung: 6, game_won: 11, floor_upper: 2, floor_basement: 1, dishes_washed: 4, match_played: 12 }, glasses: 12, butts: 10, vip: true, reviewed: true, wins: { pool: 3 } };
/** The profile part as it sits on the card's cream panel. */
const OnCard = ({ s = stats }: { s?: PlayerStats }) => <div className="panel w-[380px] p-4 text-wood"><Ranks stats={s} nick="Оксана_7" /></div>;
const meta = { title: 'Профіль/Досягнення', component: OnCard } satisfies Meta<typeof OnCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focusVisible: true } } };
// no Loading: the card shows its own loading state; this part draws from numbers already loaded
// no Error: the card shows the error; with no numbers there is nothing to draw here
export const Empty: Story = { args: { s: { ...EMPTY_STATS, since: new Date().toISOString() } } };
export const Grid: Story = { render: () => <div className="w-[380px] bg-cream p-3 text-wood"><AchievementGrid list={achievements(stats).slice(0, 12)} /></div> };
export const LevelSheet: Story = { render: () => { const [on, setOn] = useState(true); return on ? <LevelInfo stats={stats} onClose={() => setOn(false)} /> : <button className="btn" onClick={() => setOn(true)}>Відкрити</button>; } };
export const AllPage: Story = { render: () => <AchievementsPage stats={stats} nick="Оксана_7" onClose={() => undefined} /> };

/** The page with the filter «Рейд» pressed: only the three raid achievements. */
export const RaidOnly: Story = { render: () => <AchievementsPage stats={{ ...stats, acts: { ...stats.acts, raid_exit: 1, raid_kill: 1 } }} nick="Оксана_7" onClose={() => undefined} />, play: async ({ canvasElement }) => { (canvasElement.querySelector('[aria-label="Показати"] button:last-child') as HTMLButtonElement | null)?.click(); } };
