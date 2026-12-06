import type { ReactNode } from 'react';
import type { Need } from '../game/logic';

type Facet = [points: string, fill: string];
const facets = (list: Facet[]) => list.map(([p, c], i) => <polygon key={i} points={p} fill={c} stroke={c} strokeWidth=".5" strokeLinejoin="round" />);
const fan = (cx: number, cy: number, ring: [number, number][], fills: string[]) => ring.map(([x, y], i) => {
  const [x2, y2] = ring[(i + 1) % ring.length], c = fills[i % fills.length];
  return <polygon key={i} points={`${cx},${cy} ${x},${y} ${x2},${y2}`} fill={c} stroke={c} strokeWidth=".5" strokeLinejoin="round" />;
});


const SKIN = ['#ffd0a8', '#f0b080', '#ffdcc0', '#e8a574'];
/** A head as an octagon cut into four shaded triangles pairs. */
const head = (cx: number, cy: number) => fan(cx, cy, ([[0, -6], [4.2, -4.2], [6, 0], [4.2, 4.2], [0, 6], [-4.2, 4.2], [-6, 0], [-4.2, -4.2]] as [number, number][]).map(([x, y]) => [cx + x, cy + y] as [number, number]), SKIN);
const LEGS: Facet[] = [['18,32 24,32 24,45 18,45', '#2f4a8a'], ['24,32 30,32 30,45 24,45', '#243a70']];
const TORSO: Facet[] = [['18,18 24,18 24,33 17,33', '#ee5f84'], ['24,18 30,18 31,33 24,33', '#b3123d']];
const L_ARM = '#d93a62', R_ARM = '#c4284f', HAND = '#f0b080', SPARK = '#ffd23f';
/** A small person: shared torso and legs, the arms say what they are doing. */
const person = (arms: Facet[], legs: Facet[] = LEGS) => <>{facets([...legs, ...TORSO, ...arms])}{head(24, 11)}</>;
const FACE = fan(24, 24, [[24, 5], [37.4, 10.6], [43, 24], [37.4, 37.4], [24, 43], [10.6, 37.4], [5, 24], [10.6, 10.6]], ['#ffe266', '#ffd23f', '#ffc21f', '#ffd84a', '#f7b514', '#ffcb2e', '#ffdc58', '#ffc21f']);
const EYES: Facet[] = [['14,17 20,17 20,25 14,25', '#5a3a10'], ['28,17 34,17 34,25 28,25', '#5a3a10']];
const octagon = (cx: number, cy: number, r: number) => ([[0, -1], [0.7, -0.7], [1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7]] as [number, number][]).map(([x, y]) => `${(cx + x * r).toFixed(1)},${(cy + y * r).toFixed(1)}`).join(' ');

/** Low-poly icons: every shape is a few flat facets in two or three shades, like a tiny 3D model seen from the front. */
const ART = {
  /** Inventory: a leather satchel with a gold clasp. */
  bag: <>
    <path d="M17 18v-5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5" fill="none" stroke="#6b3a12" strokeWidth="3" strokeLinecap="round" />
    {facets([['8,18 24,18 24,42 6,42', '#c9792f'], ['24,18 40,18 42,42 24,42', '#a35d1f'], ['8,18 24,18 24,27 12,27', '#e5964a'], ['24,18 40,18 36,27 24,27', '#bf7129'], ['21,24 27,24 27,31 21,31', '#f2c14e'], ['21,24 27,24 24,31', '#ffe08a']])}
  </>,
  /** The phone: a dark handset with a cherry screen. */
  phone: <>
    {facets([['14,5 34,5 36,43 12,43', '#2b2b30'], ['14,5 34,5 24,24', '#3d3d44'], ['17,9 31,9 32,36 16,36', '#c2123f'], ['17,9 31,9 24,22', '#e0356a'], ['16,36 32,36 31,39 17,39', '#8f0d2e']])}
    <circle cx="24" cy="41" r="1.3" fill="#8a8a92" />
  </>,
  /** Emoticons: a faceted yellow face. */
  smile: <>
    {fan(24, 24, [[24, 5], [37.4, 10.6], [43, 24], [37.4, 37.4], [24, 43], [10.6, 37.4], [5, 24], [10.6, 10.6]], ['#ffe266', '#ffd23f', '#ffc21f', '#ffd84a', '#f7b514', '#ffcb2e', '#ffdc58', '#ffc21f'])}
    {facets([['14,17 20,17 20,25 14,25', '#5a3a10'], ['28,17 34,17 34,25 28,25', '#5a3a10'], ['14,30 34,30 29,37 19,37', '#7a2a1a'], ['19,30 29,30 29,32 19,32', '#fff4d6']])}
  </>,
  /** Style: a cherry-red T-shirt. */
  shirt: <>
    {facets([['16,8 22,8 24,12 24,40 15,40 15,21 11,24 5,16', '#ee5f84'], ['24,12 26,8 32,8 43,16 37,24 33,21 33,40 24,40', '#b3123d'], ['16,8 5,16 11,24 15,21', '#f58aa5'], ['32,8 43,16 37,24 33,21', '#8e0f31'], ['22,8 24,12 26,8', '#6a0b25']])}
  </>,
  heart: <>
    {facets([['24,15 18,8 10,9 6,18 12,28 24,41', '#ef5b7c'], ['24,15 30,8 38,9 42,18 36,28 24,41', '#c9264f'], ['10,9 18,8 14,16 8,17', '#ff9db3'], ['24,15 30,8 33,15', '#e04068']])}
  </>,
  glass: <>
    {facets([['7,10 24,10 24,28', '#c9ecfa'], ['24,10 41,10 24,28', '#8fd2ee'], ['12,16 24,16 24,28', '#58b6e6'], ['24,16 36,16 24,28', '#3a98c8'], ['23,28 25,28 25,40 23,40', '#9fb4bf'], ['15,40 33,40 33,43 15,43', '#7f95a2'], ['31,4 35,8 31,12 27,8', '#6a9a2a'], ['31,4 35,8 31,8', '#9ccb4e']])}
  </>,
  wallet: <>
    {facets([['6,14 24,14 24,40 6,40', '#4aa860'], ['24,14 42,14 42,40 24,40', '#2f7d3f'], ['6,14 42,14 42,19 6,19', '#7fd093'], ['31,24 42,24 42,33 31,33', '#f2c14e'], ['31,24 42,24 31,33', '#ffe08a']])}
  </>,
  note: <>
    {facets([['18,9 38,5 38,13 18,17', '#8b5cf6'], ['18,9 21,9 21,34 18,34', '#6d3fd0'], ['35,5 38,5 38,30 35,30', '#6d3fd0'], ['9,33 13,30 21,31 23,35 19,39 11,38', '#a78bfa'], ['9,33 13,30 17,34 11,38', '#c9bcff'], ['26,29 30,26 38,27 40,31 36,35 28,34', '#a78bfa'], ['26,29 30,26 34,30 28,34', '#c9bcff']])}
  </>,
  person: <>
    {facets([['24,7 31,10 33,17 29,24 24,25', '#f0b080'], ['24,7 17,10 15,17 19,24 24,25', '#ffd0a8'], ['24,29 30,28 38,32 40,42 24,42', '#2a5cb0'], ['24,29 18,28 10,32 8,42 24,42', '#3a7ad8'], ['19,24 24,25 29,24 30,28 24,29 18,28', '#d99a6a']])}
  </>,
  megaphone: <>
    {facets([['6,19 16,19 16,29 6,29', '#ffb199'], ['16,19 38,9 38,24 16,24', '#ff7a59'], ['16,24 38,24 38,39 16,29', '#d9482a'], ['12,29 18,29 20,41 14,41', '#8a3a22'], ['41,17 45,15 45,33 41,31', '#ffd23f']])}
  </>,
  mic: <>
    <path d="M11 22c0 8 5 13 13 13s13-5 13-13" fill="none" stroke="#5a6478" strokeWidth="2.6" strokeLinecap="round" />
    {facets([['18,6 24,6 24,30 20,30 16,24 16,16', '#e3e9f2'], ['24,6 30,6 32,16 32,24 28,30 24,30', '#aeb8c8'], ['16,15 32,15 32,19 16,19', '#8f9bb0'], ['23,35 25,35 25,42 23,42', '#5a6478'], ['16,42 32,42 32,44 16,44', '#5a6478']])}
  </>,
  chat: <>
    {facets([['6,10 42,10 42,32 6,32', '#7cc4ff'], ['6,10 24,10 24,32 6,32', '#a6d8ff'], ['14,32 26,32 14,42', '#4a9be0']])}
    <path d="M13 18h22M13 24h14" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
  </>,
  speaker: <>
    <path d="M32 17c3 4 3 10 0 14M37 12c6 7 6 17 0 24" fill="none" stroke="#ffc21f" strokeWidth="2.8" strokeLinecap="round" />
    {facets([['5,18 14,18 14,30 5,30', '#8a94a8'], ['14,18 25,9 25,24 14,24', '#c3cad8'], ['14,24 25,24 25,39 14,30', '#9aa4b8']])}
  </>,

  laugh: <>{FACE}{facets([['13,23 17,17 21,23 19,23 17,20 15,23', '#5a3a10'], ['27,23 31,17 35,23 33,23 31,20 29,23', '#5a3a10'], ['13,28 35,28 31,38 17,38', '#7a2a1a'], ['19,34 29,34 27,38 21,38', '#e0527a'], ['15,28 33,28 32,30 16,30', '#fff4d6']])}</>,
  sad: <>{FACE}{facets([...EYES, ['15,36 19,31 29,31 33,36 29,34 19,34', '#7a2a1a'], ['34,25 36,29 34,32 32,29', '#58b6e6']])}</>,
  emote: <>{FACE}{facets([...EYES, ['18,31 30,31 27,35 21,35', '#7a2a1a'], ['9,27 15,27 15,32 9,32', '#ff8fa3'], ['33,27 39,27 39,32 33,32', '#ff8fa3']])}</>,
  facepalm: <>{FACE}{facets([['27,18 33,18 33,23 27,23', '#5a3a10'], ['26,33 34,33 32,36 28,36', '#7a2a1a'], ['5,15 22,12 26,29 9,34', '#f0a868'], ['5,15 22,12 21,17 6,20', '#ffc891'], ['9,34 26,29 25,34 11,38', '#d98a4a']])}</>,
  think: <>{facets([['24,5 33,9 36,18 31,26 31,33 17,33 17,26 12,18 15,9', '#ffd23f'], ['24,5 15,9 12,18 17,26 17,33 24,33', '#ffe680'], ['18,35 30,35 30,40 18,40', '#9aa4b8'], ['20,41 28,41 28,44 20,44', '#6f7a90'], ['24,12 28,18 24,26 20,18', '#fff4b8']])}</>,
  wave: person([['18,19 14,20 13,31 17,31', L_ARM], ['13,31 17,31 17,35 13,35', HAND], ['30,19 34,20 40,9 36,7', R_ARM], ['36,7 40,9 42,4 38,3', HAND], ['42,10 46,12 42,14', SPARK]]),
  clap: person([['18,19 15,22 22,29 24,26', L_ARM], ['30,19 33,22 26,29 24,26', R_ARM], ['21,26 27,26 27,31 21,31', HAND], ['35,8 37,13 33,12', SPARK], ['11,10 14,14 10,14', SPARK]]),
  salute: person([['18,19 14,20 13,31 17,31', L_ARM], ['13,31 17,31 17,35 13,35', HAND], ['30,19 35,19 35,11 31,11', R_ARM], ['27,8 34,7 34,11 27,12', HAND]]),
  bow: <>{facets([['26,30 32,30 32,45 26,45', '#243a70'], ['21,30 26,30 26,45 21,45', '#2f4a8a'], ['16,22 28,22 31,34 20,34', '#d93a62'], ['28,22 34,25 31,34', '#b3123d'], ['12,30 18,30 20,40 14,40', L_ARM]])}{head(13, 22)}</>,
  cheer: person([['18,19 14,21 8,9 12,6', L_ARM], ['12,6 8,9 5,5 9,3', HAND], ['30,19 34,21 40,9 36,6', R_ARM], ['36,6 40,9 43,5 39,3', HAND], ['22,3 24,1 26,3 24,5', SPARK], ['3,16 5,19 2,19', SPARK], ['45,16 47,19 44,19', SPARK]]),
  dance: person([['18,19 14,21 8,12 12,9', L_ARM], ['12,9 8,12 5,8 9,6', HAND], ['30,19 34,21 40,30 36,32', R_ARM], ['36,32 40,30 43,34 39,36', HAND]], [['18,32 23,32 15,45 11,43', '#2f4a8a'], ['25,32 30,32 37,44 33,46', '#243a70']]),
  shrug: person([['18,19 11,24 8,19 15,15', L_ARM], ['8,19 5,15 8,13 11,17', HAND], ['30,19 37,24 40,19 33,15', R_ARM], ['40,19 43,15 40,13 37,17', HAND]]),
  stroke: <>{facets([['15,30 24,25 24,43 13,38', '#d99c6a'], ['24,25 33,30 35,38 24,43', '#b87848'], ['11,17 15,22 11,27 7,22', '#e0a878'], ['19,8 23,13 19,18 15,13', '#e0a878'], ['29,8 33,13 29,18 25,13', '#e0a878'], ['37,17 41,22 37,27 33,22', '#e0a878']])}</>,
  treat: <>{facets([['8,20 24,20 24,42 8,42', '#e0527a'], ['24,20 40,20 40,42 24,42', '#b3123d'], ['6,14 42,14 42,20 6,20', '#f58aa5'], ['22,14 26,14 26,42 22,42', '#f2c14e'], ['24,14 15,6 20,4 24,10', '#ffd978'], ['24,14 33,6 28,4 24,10', '#e2a93b']])}</>,
  tray: <>{facets([['6,30 42,30 38,36 10,36', '#c3cad8'], ['6,30 24,30 24,36 10,36', '#e3e9f2'], ['20,12 28,12 27,30 21,30', '#8fd2ee'], ['24,12 28,12 27,30 24,30', '#58b6e6'], ['18,38 30,38 28,42 20,42', '#8a94a8']])}</>,
  wash: <>{facets([['5,24 43,24 37,41 11,41', '#58b6e6'], ['5,24 24,24 24,41 11,41', '#8fd2ee'], ['5,21 43,21 43,24 5,24', '#dfe6f0'], ['30,8 34,10 34,15 30,17 26,15 26,10', '#bfe6f5'], ['16,5 19,7 19,11 16,13 13,11 13,7', '#e3f4fb']])}</>,
  water: <>{facets([['24,5 12,24 15,35 24,42', '#8fd2ee'], ['24,5 36,24 33,35 24,42', '#58b6e6'], ['18,24 21,15 21,27', '#d8f2fc']])}</>,
  talk: <>{facets([['5,7 29,7 29,25 18,25 10,31 11,25 5,25', '#ffd36b'], ['29,7 29,25 18,25 23,16', '#f2b93a'], ['20,21 43,21 43,36 38,36 40,43 31,36 20,36', '#f7a8b8'], ['43,21 43,36 38,36 33,28', '#e0728a']])}</>,
  duel: <>{facets([['8,5 12,5 41,34 37,38', '#e3e9f2'], ['12,5 41,34 37,38', '#aeb8c8'], ['40,5 36,5 7,34 11,38', '#e3e9f2'], ['36,5 7,34 11,38', '#aeb8c8'], ['29,33 38,42 34,46 25,37', '#8a4a16'], ['19,33 10,42 14,46 23,37', '#8a4a16']])}</>,
  games: <>{facets([['6,18 42,18 45,32 39,39 30,30 18,30 9,39 3,32', '#6a74d9'], ['24,18 42,18 45,32 39,39 30,30 24,30', '#4a52b8'], ['10,22 13,22 13,25 16,25 16,28 13,28 13,31 10,31 10,28 7,28 7,25 10,25', '#ffffff'], ['34,20 37,23 34,26 31,23', '#ffd23f'], ['38,25 41,28 38,31 35,28', '#ff7a59']])}</>,
  aura: <>{fan(24, 25, [[24, 6], [28.7, 18.5], [42.1, 19.1], [31.6, 27.5], [35.2, 40.4], [24, 33], [12.8, 40.4], [16.4, 27.5], [5.9, 19.1], [19.3, 18.5]], ['#ffe680', '#ffd23f', '#f7b514', '#ffc21f', '#ffdc58'])}</>,
  mute: <>{facets([['5,18 14,18 14,30 5,30', '#8a94a8'], ['14,18 25,9 25,24 14,24', '#c3cad8'], ['14,24 25,24 25,39 14,30', '#9aa4b8'], ['30,16 34,12 44,32 40,36', '#e0274f'], ['40,12 44,16 34,36 30,32', '#c2183f']])}</>,
  dice: <>{facets([['6,14 24,6 42,14 24,22', '#ffffff'], ['6,14 24,22 24,42 6,34', '#e3dccf'], ['24,22 42,14 42,34 24,42', '#c8bfae'], ['24,12 27,14 24,16 21,14', '#26262a'], ['11,26 14,28 11,31 8,29', '#26262a'], ['18,34 21,36 18,39 15,37', '#26262a'], ['30,30 33,28 33,33 30,35', '#26262a'], ['36,24 39,22 39,27 36,29', '#26262a']])}</>,
  four: <>{facets([['5,7 43,7 43,41 5,41', '#3a5fc0'], ['24,7 43,7 43,41 24,41', '#2f4fa6']])}<polygon points={octagon(14, 16, 4.5)} fill="#ff5a4f" /><polygon points={octagon(24, 16, 4.5)} fill="#ffd23f" /><polygon points={octagon(34, 16, 4.5)} fill="#ff5a4f" /><polygon points={octagon(14, 26, 4.5)} fill="#ffd23f" /><polygon points={octagon(24, 26, 4.5)} fill="#ff5a4f" /><polygon points={octagon(34, 26, 4.5)} fill="#ffd23f" /><polygon points={octagon(14, 36, 4.5)} fill="#ff5a4f" /><polygon points={octagon(24, 36, 4.5)} fill="#ffd23f" /></>,
  ttt: <>{facets([['17,5 21,5 21,43 17,43', '#8a5a34'], ['27,5 31,5 31,43 27,43', '#8a5a34'], ['5,17 43,17 43,21 5,21', '#a8744a'], ['5,27 43,27 43,31 5,31', '#a8744a'], ['7,8 10,5 17,12 14,15', '#e0274f'], ['17,8 14,5 7,12 10,15', '#c2183f']])}<polygon points={octagon(24, 24, 3.6)} fill="#f2c14e" /></>,
  shop: <>{facets([['10,14 24,14 24,42 8,42', '#ffa04a'], ['24,14 38,14 40,42 24,42', '#e2742a'], ['10,14 38,14 38,18 10,18', '#ffc88a']])}<path d="M17 14v-3a7 7 0 0 1 14 0v3" fill="none" stroke="#8a3a12" strokeWidth="2.6" strokeLinecap="round" /></>,
  medicine: <>{facets([['8,8 40,8 40,40 8,40', '#ffffff'], ['24,8 40,8 40,40 24,40', '#ece6da'], ['20,12 28,12 28,20 36,20 36,28 28,28 28,36 20,36 20,28 12,28 12,20 20,20', '#e0274f'], ['24,12 28,12 28,20 36,20 36,28 24,28', '#c2183f']])}</>,
  atm: <>{facets([['8,5 24,5 24,43 8,43', '#9aa4b8'], ['24,5 40,5 40,43 24,43', '#7f89a0'], ['12,9 36,9 36,21 12,21', '#7fe0f0'], ['24,9 36,9 36,21 24,21', '#4fc3dc'], ['13,27 35,27 35,30 13,30', '#26262a'], ['16,33 32,33 32,40 16,40', '#6ac27d']])}</>,
  sit: <>{facets([['9,5 17,5 20,26 12,26', '#a8744a'], ['9,5 12,5 12,26 9,26', '#c9925f'], ['8,26 36,26 41,33 13,33', '#8a5a34'], ['8,26 22,26 22,33 13,33', '#a8744a'], ['12,33 16,33 15,44 11,44', '#6a4122'], ['33,33 37,33 38,44 34,44', '#6a4122']])}</>,
  smoke: <>{facets([['4,28 32,28 32,35 4,35', '#f6f1e8'], ['4,28 32,28 32,31 4,31', '#ffffff'], ['32,28 44,28 44,35 32,35', '#e0903f'], ['32,28 44,28 44,31 32,31', '#f2b061'], ['28,13 33,8 35,15 31,20', '#c3cad8'], ['37,7 41,3 43,9 39,13', '#aeb8c8']])}</>,
  staff: <>{facets([['10,5 24,5 24,43 10,43', '#a8744a'], ['24,5 38,5 38,43 24,43', '#8a5a34'], ['14,10 24,10 24,22 14,22', '#c9925f'], ['24,10 34,10 34,22 24,22', '#a8744a'], ['30,26 35,26 35,31 30,31', '#f2c14e']])}</>,
  tidy: <>{facets([['30,3 34,5 18,29 14,26', '#8a5a34'], ['8,26 22,30 17,43 3,38', '#ffd23f'], ['15,28 22,30 17,43 11,41', '#e2a93b']])}</>,
  eye: <>{facets([['3,24 14,14 34,14 45,24', '#ffffff'], ['3,24 14,34 34,34 45,24', '#dfe6f0']])}<polygon points={octagon(24, 24, 9)} fill="#4a7fd0" /><polygon points={octagon(24, 24, 4)} fill="#1a1a1c" /></>,
  /** First or third person: a film camera. */
  view: <>{facets([['5,18 18,18 18,39 5,39', '#8a94a8'], ['18,18 31,18 31,39 18,39', '#6a748a'], ['31,25 43,18 43,39 31,32', '#58b6e6'], ['31,28 43,28 43,39 31,32', '#3a98c8'], ['9,22 14,22 14,27 9,27', '#e0274f']])}<polygon points={octagon(12, 12, 6)} fill="#ffd23f" /><polygon points={octagon(25, 11, 7)} fill="#f2b93a" /></>,
  zoomIn: <>{facets([['29,29 33,25 43,35 39,39', '#8a4a16']])}<polygon points={octagon(20, 20, 14)} fill="#8fd2ee" /><polygon points={octagon(20, 20, 14)} fill="#58b6e6" opacity=".35" />{facets([['17,12 23,12 23,17 28,17 28,23 23,23 23,28 17,28 17,23 12,23 12,17 17,17', '#ffffff']])}</>,
  zoomOut: <>{facets([['29,29 33,25 43,35 39,39', '#8a4a16']])}<polygon points={octagon(20, 20, 14)} fill="#8fd2ee" /><polygon points={octagon(20, 20, 14)} fill="#58b6e6" opacity=".35" />{facets([['12,17 28,17 28,23 12,23', '#ffffff']])}</>,
  turnL: <><path d="M36 29a13 13 0 1 1-3-15" fill="none" stroke="#4aa8d8" strokeWidth="5" strokeLinecap="butt" />{facets([['27,5 40,15 26,21', '#2a7fb0']])}</>,
  turnR: <g transform="translate(48 0) scale(-1 1)"><path d="M36 29a13 13 0 1 1-3-15" fill="none" stroke="#4aa8d8" strokeWidth="5" strokeLinecap="butt" />{facets([['27,5 40,15 26,21', '#2a7fb0']])}</g>,
  coin: <><polygon points={octagon(24, 24, 19)} fill="#e2a93b" /><polygon points={octagon(24, 24, 14)} fill="#ffd978" />{facets([['24,10 38,24 24,38', '#f2c14e'], ['21,16 27,16 27,20 31,20 31,26 27,26 27,32 21,32 21,26 17,26 17,20 21,20', '#b07a14']])}</>,
} satisfies Record<string, ReactNode>;
export type PolyName = keyof typeof ART;
/** The bare shapes, for drawing inside another SVG (the action wheel). */
export const polyArt = (name: PolyName): ReactNode => ART[name];
export const POLY_NAMES = Object.keys(ART) as PolyName[];

/** A colourful low-poly icon on a 48-point grid. */
export const Poly = ({ name, size = 28 }: { name: PolyName; size?: number }) => <svg className="lp" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">{ART[name]}</svg>;

/** The needs, drawn as small colourful pictures. */
export const NeedPic = ({ k, size = 34 }: { k: Need; size?: number }) => {
  const p = { viewBox: '0 0 48 48', width: size, height: size, 'aria-hidden': true, className: 'lp' } as const;
  if (k === 'thirst') return <svg {...p}><path d="M10 8h28l-4 32a4 4 0 0 1-4 3H18a4 4 0 0 1-4-3z" fill="#bfe6f5" stroke="#2b6f8e" strokeWidth="2.200" strokeLinejoin="round" /><path d="M13 20h22l-2 20H15z" fill="#4aa8d8" /><circle cx="22" cy="28" r="2" fill="#fff" opacity=".8" /><circle cx="28" cy="34" r="1.500" fill="#fff" opacity=".8" /><path d="M30 4l-6 14" stroke="#e0274f" strokeWidth="3" strokeLinecap="round" /></svg>;
  if (k === 'energy') return <svg {...p}><path d="M8 20h26v12a8 8 0 0 1-8 8h-10a8 8 0 0 1-8-8z" fill="#fff4e0" stroke="#7a4a1e" strokeWidth="2.200" strokeLinejoin="round" /><path d="M34 23h3a5 5 0 0 1 0 10h-3" fill="none" stroke="#7a4a1e" strokeWidth="2.200" /><path d="M13 22h16v4H13z" fill="#7a4a1e" /><path d="M15 6c-2 3 2 4 0 8M22 6c-2 3 2 4 0 8M29 6c-2 3 2 4 0 8" fill="none" stroke="#b0a090" strokeWidth="2" strokeLinecap="round" /></svg>;
  if (k === 'fun') return <svg {...p}><circle cx="24" cy="26" r="16" fill="#d9d2e8" stroke="#4a3a7a" strokeWidth="2.200" /><path d="M8 26h32M24 10v32M12 16q12 6 24 0M12 36q12-6 24 0" fill="none" stroke="#4a3a7a" strokeWidth="1.500" /><path d="M24 2v8" stroke="#4a3a7a" strokeWidth="2.200" strokeLinecap="round" /><path d="M6 8l3 3M42 8l-3 3M2 22h4M46 22h-4" stroke="#f0a020" strokeWidth="2.500" strokeLinecap="round" /></svg>;
  if (k === 'social') return <svg {...p}><path d="M6 8h24a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H18l-7 6v-6H6a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3z" fill="#ffd36b" stroke="#8a5a10" strokeWidth="2.200" strokeLinejoin="round" /><path d="M22 22h18a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-3v5l-6-5h-9a3 3 0 0 1-3-3V25a3 3 0 0 1 3-3z" fill="#f7a8b8" stroke="#8a2a48" strokeWidth="2.200" strokeLinejoin="round" /><path d="M9 14h14M9 19h8" stroke="#8a5a10" strokeWidth="2" strokeLinecap="round" /></svg>;
  return <svg {...p}><rect x="6" y="6" width="36" height="36" rx="9" fill="#fff" stroke="#2f8f4f" strokeWidth="2.200" /><path d="M20 12h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill="#3f9f58" /></svg>;
};
