import type { ReactNode } from 'react';

type Facet = [points: string, fill: string];
const facets = (list: Facet[]) => list.map(([p, c], i) => <polygon key={i} points={p} fill={c} stroke={c} strokeWidth=".5" strokeLinejoin="round" />);
const octagon = (cx: number, cy: number, r: number) => ([[0, -1], [0.7, -0.7], [1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7]] as [number, number][]).map(([x, y]) => `${(cx + x * r).toFixed(1)},${(cy + y * r).toFixed(1)}`).join(' ');
const stroke = (d: string, c: string, w = 4) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;

/** The raid's icons: the same low-poly look as `Poly` (48 grid, flat facets in two or three shades), so the bar and the raid read as one game. */
const ART = {
  door: <>{facets([['10,6 38,6 38,44 10,44', '#6b4a2e'], ['14,10 34,10 34,44 14,44', '#a8744a'], ['14,10 24,10 24,44 14,44', '#c08a5a']])}<polygon points={octagon(30, 28, 2.4)} fill="#ffd23f" /></>,
  exit: <>{facets([['6,6 28,6 28,44 6,44', '#3f7d3a'], ['10,10 24,10 24,44 10,44', '#58a851'], ['26,19 34,19 34,13 44,24 34,35 34,29 26,29', '#ffd23f']])}</>,
  skull: <>{facets([['8,22 13,10 24,6 24,34 8,30', '#e9e4d8'], ['24,6 35,10 40,22 40,30 24,34', '#cfc8b8'], ['15,34 33,34 33,42 15,42', '#bdb5a3'], ['12,19 20,19 20,27 12,27', '#2b2f38'], ['28,19 36,19 36,27 28,27', '#2b2f38']])}</>,
  clock: <><polygon points={octagon(24, 24, 19)} fill="#cfc8b8" /><polygon points={octagon(24, 24, 15)} fill="#f6f1e8" />{stroke('M24 13v11l7 4', '#2b2f38', 3.5)}</>,
  scrap: <><polygon points={octagon(24, 24, 18)} fill="#9fb4c7" />{facets([['24,6 42,24 24,42', '#b8c9d8']])}<polygon points={octagon(24, 24, 7)} fill="#5f7285" /></>,
  target: <><polygon points={octagon(24, 24, 19)} fill="#c8283f" /><polygon points={octagon(24, 24, 13)} fill="#f6f1e8" /><polygon points={octagon(24, 24, 7)} fill="#c8283f" />{stroke('M24 2v10M24 36v10M2 24h10M36 24h10', '#f6f1e8', 3)}</>,
  coin: <><polygon points={octagon(24, 24, 19)} fill="#e2a93b" /><polygon points={octagon(24, 24, 14)} fill="#ffd978" />{facets([['24,10 38,24 24,38', '#f2c14e']])}</>,
  check: <><polygon points={octagon(24, 24, 19)} fill="#3f9d4a" />{stroke('M14 25l7 7 13-14', '#fff', 5)}</>,
  close: <><polygon points={octagon(24, 24, 19)} fill="#5a3624" />{stroke('M16 16l16 16M32 16L16 32', '#faf8f5', 5)}</>,
  retry: <>{stroke('M38 26a14 14 0 1 1-4-11', '#ffd23f', 5)}{facets([['32,6 42,18 28,20', '#ffd23f']])}</>,
  search: <><polygon points={octagon(20, 20, 14)} fill="#8fd2ee" /><polygon points={octagon(20, 20, 9)} fill="#dff4fc" />{facets([['30,30 34,26 44,36 40,40', '#8a4a16']])}</>,
  storm: <>{facets([['8,22 14,14 26,10 38,14 42,24 8,24', '#8a94a8'], ['26,10 38,14 42,24 26,24', '#6a748a'], ['6,24 44,24 40,30 10,30', '#a9b2c4'], ['26,26 34,26 28,34 34,34 22,46 25,36 19,36', '#ffd23f']])}</>,
  plus: <><polygon points={octagon(24, 24, 19)} fill="#3f9d4a" />{stroke('M24 14v20M14 24h20', '#fff', 5)}</>,
  crown: <>{facets([['6,34 8,14 18,24 24,10 30,24 40,14 42,34', '#e2a93b'], ['6,34 42,34 42,40 6,40', '#b8851f']])}</>,
  eye: <>{facets([['4,24 24,10 44,24 24,38', '#f4f0e6']])}<circle cx="24" cy="24" r="8" fill="#3a2a20" /><circle cx="27" cy="21" r="2.5" fill="#fff" /></>,
  heart: <>{facets([['24,42 6,22 8,12 16,8 24,14', '#e0405f'], ['24,42 42,22 40,12 32,8 24,14', '#b3123d']])}</>,
  shield: <>{facets([['24,5 8,11 8,26 24,43', '#5b8fd8'], ['24,5 40,11 40,26 24,43', '#3f6fb8']])}</>,
  ammo: <>{facets([['8,18 16,18 16,42 8,42', '#e2a93b'], ['16,18 22,18 22,42 16,42', '#b8851f'], ['8,18 12,8 16,18', '#ffd978'], ['19,18 23,8 27,18', '#ffd978'], ['22,18 30,18 30,42 22,42', '#e2a93b'], ['30,18 36,18 36,42 30,42', '#b8851f'], ['30,18 34,8 38,18', '#ffd978']])}</>,
  medkit: <>{facets([['6,12 42,12 42,42 6,42', '#f6f1e8'], ['24,12 42,12 42,42 24,42', '#e0d8c8'], ['20,18 28,18 28,24 34,24 34,30 28,30 28,36 20,36 20,30 14,30 14,24 20,24', '#c8283f'], ['16,6 32,6 32,12 16,12', '#9a8f7c']])}</>,
  bomb: <><polygon points={octagon(22, 28, 15)} fill="#2b2f38" />{facets([['22,13 37,28 22,43', '#3d4350']])}{stroke('M30 14l5-6', '#c9925f', 3)}<polygon points={octagon(37, 7, 4)} fill="#ffd23f" /></>,
  pistol: <>{facets([['4,12 38,12 38,22 4,22', '#6a748a'], ['4,12 38,12 38,16 4,16', '#8a94a8'], ['10,22 22,22 18,42 8,42', '#3d4350'], ['38,14 44,14 44,20 38,20', '#2b2f38']])}</>,
  shotgun: <>{facets([['16,14 46,14 46,20 16,20', '#8a94a8'], ['16,20 46,20 46,24 16,24', '#6a748a'], ['2,22 18,18 18,28 8,40 2,40', '#8a5a34'], ['18,20 34,20 34,28 18,28', '#a8744a']])}</>,
  crate: <>{facets([['5,10 43,10 43,42 5,42', '#a8744a'], ['24,10 43,10 43,42 24,42', '#8a5a34'], ['5,10 43,10 43,17 5,17', '#c9925f'], ['5,24 43,24 43,28 5,28', '#6b4a2e']])}</>,
} satisfies Record<string, ReactNode>;

export type RaidIconName = keyof typeof ART;
export const RAID_ICON_NAMES = Object.keys(ART) as RaidIconName[];

/** One raid icon. Decorative: the words next to it, or the button's `aria-label`, carry the meaning. */
export const RaidIcon = ({ name, size = 24 }: { name: RaidIconName; size?: number }) => <svg className="lp" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false">{ART[name]}</svg>;
