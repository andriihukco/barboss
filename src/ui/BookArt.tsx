import type { ReactNode } from 'react';
import type { Scale } from '../game/guestbook';

/** Flat low-poly pictures for the consumer corner, in the same facet style as the inventory icons. Decorative: the text beside each one says everything. */
const P = ({ p, c }: { p: string; c: string }) => <polygon points={p} fill={c} stroke={c} strokeWidth=".6" strokeLinejoin="round" />;
const oct = (cx: number, cy: number, r: number) => [[0, -1], [0.7, -0.7], [1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7]].map(([x, y]) => `${(cx + x * r).toFixed(1)},${(cy + y * r).toFixed(1)}`).join(' ');
const OFF: [string, string, string] = ['#e4dccf', '#d3c9b8', '#c3b8a5'];

/** One mark of a rating scale. `on` is a filled mark, otherwise it is a pale outline of the same shape. */
export function ScaleIcon({ scale, on = true, size = 28 }: { scale: Scale; on?: boolean; size?: number }) {
  const t = on ? PALETTE[scale] : OFF;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden focusable="false">
      {scale === 'glass' && <><P p="5,3 19,3 17,21 7,21" c={t[1]} /><P p="5.6,8 18.4,8 17,21 7,21" c={t[0]} /><P p="12,8 18.4,8 17,21 12,21" c={t[2]} /><P p="7,4.5 9,4.5 8.6,7 7.2,7" c={on ? '#fff3d0' : t[1]} /></>}
      {scale === 'star' && <><P p="12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6" c={t[0]} /><P p="12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3" c={t[2]} /><P p="12,2 14.9,8.6 12,12 9.1,8.6" c={on ? '#f6d27a' : t[1]} /></>}
      {scale === 'cherry' && <><path d="M8.5 13.5 12.5 3.5 16.5 14" fill="none" stroke={on ? '#4a7a1e' : t[2]} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /><P p="12.5,3.5 19,5 15.5,7.5" c={on ? '#5f9a1e' : t[1]} /><P p={oct(8, 17, 5)} c={t[0]} /><P p={oct(16.5, 17.5, 4.5)} c={t[2]} /><P p="6,15 8,14.2 8.4,16 6.6,16.6" c={on ? '#ee7a99' : t[1]} /></>}
      {scale === 'chili' && <><P p="3,21 4.5,13 9,8 15,6.5 18,9 13,11 9,16" c={t[0]} /><P p="3,21 9,16 13,11 18,9 16,13 11,18" c={t[2]} /><P p="15,6.5 17,3 20.5,3.5 18,9" c={on ? '#5f9a1e' : t[1]} /></>}
      {scale === 'lime' && <><P p={oct(12, 12, 10)} c={t[2]} /><P p={oct(12, 12, 8)} c={t[0]} />{[0, 45, 90, 135].map((a) => <line key={a} x1="12" y1="4.5" x2="12" y2="19.5" stroke={on ? '#e9f6c8' : t[1]} strokeWidth="1.2" strokeLinecap="round" transform={`rotate(${a} 12 12)`} />)}</>}
    </svg>
  );
}
const PALETTE: Record<Scale, [string, string, string]> = {
  glass: ['#f0b84a', '#b7791f', '#d99a2b'],
  star: ['#f4c14d', '#d99a2b', '#e2a93b'],
  cherry: ['#d6204f', '#8f0c2c', '#b3123d'],
  chili: ['#e8452a', '#a82a14', '#c93b1f'],
  lime: ['#9bd13b', '#5f9a1e', '#7bb22a'],
};

const frame = (children: ReactNode) => <svg viewBox="0 0 160 100" className="book-art" aria-hidden focusable="false"><polygon points="10,0 150,0 160,10 160,90 150,100 10,100 0,90 0,10" fill="#f3ead9" />{children}</svg>;
const FLOOR = <P p="0,84 160,84 160,100 0,100" c="#e6d6b8" />;

/** A cocktail on the bar and a stack of coins. */
export const ArtEarn = () => frame(<>
  {FLOOR}
  <P p="10,58 150,58 150,84 10,84" c="#8a4b1a" /><P p="10,52 150,52 150,58 10,58" c="#c07a30" /><P p="80,58 150,58 150,84 80,84" c="#7a4015" />
  <P p="44,16 76,16 60,38" c="#b3123d" /><P p="60,16 76,16 60,38" c="#8f0c2c" /><P p="42,14 78,14 77,17 43,17" c="#fdf6e6" />
  <P p="59,38 61,38 61,50 59,50" c="#e8e0d4" /><P p="51,50 69,50 67,53 53,53" c="#e8e0d4" />
  <polygon points="70,7.4 73,9 73.6,11 72,14 70,14.6 67.5,13.5 66.4,11 67.5,8.6" fill="#7d0b2a" /><path d="M70 8 72 3" stroke="#4a7a1e" strokeWidth="1.4" />
  {[48, 42, 36].map((y, i) => <g key={y}><P p={oct(112, y + 3, 11)} c={i % 2 ? '#c98a1b' : '#e2a93b'} /></g>)}
  <text x="112" y="32" textAnchor="middle" fontSize="11" fontWeight="800" fill="#6b3a12">₴</text>
</>);

/** A cat that has been fed: the bowl, the bag of food and a happy face. */
export const ArtFeed = () => frame(<>
  {FLOOR}
  <P p="38,84 72,84 76,64 66,46 46,46 36,64" c="#e5964a" /><P p="57,46 66,46 76,64 72,84 57,84" c="#c9792f" />
  <P p="72,82 90,80 96,66 92,64 88,74 72,74" c="#c9792f" />
  <P p="42,28 72,28 76,44 57,50 38,44" c="#f0a85a" /><P p="57,28 72,28 76,44 57,50" c="#d98a3c" />
  <P p="42,28 44,15 52,26" c="#e5964a" /><P p="72,28 70,15 62,26" c="#c9792f" /><P p="44,22 45,18 49,25" c="#f2a0b4" />
  <rect x="48" y="35" width="3.4" height="4" fill="#3a2410" /><rect x="63" y="35" width="3.4" height="4" fill="#3a2410" /><P p="55,42 59,42 57,45" c="#c4284f" />
  <P p="100,82 130,82 124,92 106,92" c="#2f4a8a" /><P p="115,82 130,82 124,92 115,92" c="#243a70" />
  <P p="106,82 116,72 126,82" c="#8a4b1a" /><P p="116,72 126,82 116,82" c="#6b3a12" />
  <P p="136,56 154,56 156,88 134,88" c="#c4284f" /><P p="145,56 154,56 156,88 145,88" c="#a31f42" /><P p="138,66 152,66 152,76 138,76" c="#fdf6e6" />
  <path d="M141 71h8" stroke="#b3123d" strokeWidth="2" strokeLinecap="round" />
  <path d="M86 32c-3-4-9-1-6 4l6 6 6-6c3-5-3-8-6-4z" fill="#ee5f84" transform="translate(4 -8)" />
</>);

/** One player gives another a point of aura: a spark crosses over and a halo appears. */
export const ArtAura = () => frame(<>
  {FLOOR}
  {[40, 120].map((x, i) => <g key={x}><P p={`${x - 12},52 ${x + 12},52 ${x + 14},84 ${x - 14},84`} c={i ? '#2f4a8a' : '#c4284f'} /><P p={`${x},52 ${x + 12},52 ${x + 14},84 ${x},84`} c={i ? '#243a70' : '#a31f42'} /><P p={oct(x, 40, 9)} c="#f0b080" /><P p={oct(x, 40, 9).split(' ').filter((_, k) => k >= 1 && k <= 4).concat([`${x},40`]).join(' ')} c="#e0a070" /></g>)}
  <P p="50,60 78,52 80,57 52,67" c="#c4284f" />
  <P p="88,44 91,52 99,55 91,58 88,66 85,58 77,55 85,52" c="#e2a93b" /><P p="88,44 91,52 88,55 85,52" c="#f6d27a" />
  <polygon points="108,24 114,20 126,20 132,24 126,28 114,28" fill="none" stroke="#e2a93b" strokeWidth="3" strokeLinejoin="miter" />
  <text x="146" y="22" textAnchor="middle" fontSize="12" fontWeight="800" fill="#b3123d">+1</text>
</>);

/** The hall grows as more people come: four sections side by side, the people as dots. */
export const ArtHall = () => frame(<>
  {[['16,30 66,30 66,72 16,72', '#e8dcc8'], ['66,30 92,30 92,72 66,72', '#dccbb0'], ['92,30 118,30 118,72 92,72', '#d2bf9f'], ['118,30 144,30 144,72 118,72', '#c8b38f']].map(([pts, c]) => <P key={pts} p={pts} c={c} />)}
  {[[26, 42], [40, 60], [54, 40], [76, 56], [100, 44], [126, 60]].map(([x, y], i) => <polygon key={i} points={`${x},${y - 3.6} ${x + 3.6},${y} ${x},${y + 3.6} ${x - 3.6},${y}`} fill={i === 0 ? '#2f4a8a' : '#b3123d'} />)}
  {[66, 92, 118].map((x, i) => <path key={x} d={`M${x} 26v50`} stroke="#8a4b1a" strokeWidth="1.4" strokeDasharray="3 3" fill="none" opacity={0.7 - i * 0.1} />)}
  {[['10', 66], ['15', 92], ['20', 118]].map(([n, x]) => <text key={n} x={x} y="88" textAnchor="middle" fontSize="9" fontWeight="800" fill="#6b3a12">{n}</text>)}
</>);
