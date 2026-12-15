import type { CSSProperties } from 'react';

/** The one list of visual values. Colours repeat the @theme block of index.css, and tokens.test.ts keeps the two equal. */
export const color = {
  cream: '#faf8f5', cream2: '#efebe4', cherry: '#b3123d', cherryDark: '#7d0b2a',
  wood: '#1a1a1c', wood2: '#5a3624', leaf: '#3f7d3a', gold: '#e2a93b',
} as const;

export const font = {
  family: "'IBM Plex Sans', system-ui, -apple-system, sans-serif",
  size: { caption: 12, small: 14, body: 16, title: 20, display: 28 },
  weight: { text: 500, strong: 600, heavy: 800 },
} as const;

/** Pixels. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { control: 14, card: 16, panel: 20, round: 999 } as const;
/** The smallest thing a finger can hit. */
export const TOUCH = 44;

/** What lies over what. New layers are added here, never as a loose number. */
export const layer = { scene: 0, hud: 10, popover: 20, modal: 30, alert: 40, curtain: 50 } as const;

/** Dark bar glass for things that float over the moving scene. The tint alone keeps white text readable where blur is not supported. */
export const glass = {
  bar: { background: 'rgba(20, 16, 12, 0.72)', backdropFilter: 'blur(10px) saturate(1.3)', border: '1px solid rgba(255, 243, 224, 0.18)', boxShadow: 'inset 0 1px 0 rgba(255, 243, 224, 0.16), 0 10px 28px rgba(20, 16, 12, 0.35)', color: '#fff' },
  chip: { background: 'rgba(20, 16, 12, 0.62)', backdropFilter: 'blur(6px)', border: '1px solid rgba(255, 243, 224, 0.14)', color: '#fff' },
} as const satisfies Record<string, CSSProperties>;

/** What the raid adds to the menu skin (cream panels with cut corners, dark brown outline): the meaning colours and the outline. raid.css repeats them as `--raid-*`, and tokens.test.ts keeps the two equal. */
export const raid = { ink: '#3a2a20', edgeSoft: '#d6cdbf', hp: '#3f9d4a', hpLow: '#c8283f', armor: '#5b8fd8', warn: '#ffd27a', win: '#e2a93b', loss: '#b3123d', common: '#8f877a', rare: '#2f6fc4', epic: '#8a4fc4' } as const;

/** The navigator of the city ride: a dark map with light streets. `nitro` is the colour of its fire, its bottle and its chip. */
export const cityMap = { land: '#26322b', house: '#3d4a42', water: '#2f5f8f', lane: '#8e9488', street: '#c9c5b8', avenue: '#f2ead8', route: '#e2a93b', me: '#ffffff', nitro: '#38b6ff', dash: '#ff9a2e', fly: '#7fe0c8', ghost: '#b79cf0' } as const;
