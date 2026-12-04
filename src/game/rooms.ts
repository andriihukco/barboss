import { NavGrid, type Point } from './logic';

/** Room types available in the bar expansion */
export type RoomType = 'kitchen' | 'playroom' | 'billiards' | 'arcade';

/**
 * Room configurations with Polymolly assets from multiple packs:
 * - Cozy Home: kitchen appliances, dining furniture
 * - Supermarket: shelving, food items, checkout  
 * - Suburban Neighborhood: furniture, decor
 * - Retro Arcade & 80s: arcade machines, claw cranes, pinball
 * - Fantasy Tavern: bar fixtures, tables, storage
 * - Corner Shop: retail shelving and fixtures
 */

export interface RoomConfig {
  id: RoomType;
  name: string;
  description: string;
  bounds: { x: number; z: number; w: number; h: number };
  doorPos: Point & { yaw: number };
  nav: NavGrid;
  assets: RoomAsset[];
  seats: RoomSeat[];
  activities: GameActivity[];
}

export interface RoomAsset {
  model: string; // Polymolly model name
  x: number;
  z: number;
  yaw?: number;
  y?: number;
  scale?: number;
  tint?: Record<string, string>;
  pack: 'cozy-home' | 'supermarket' | 'suburban-neighborhood' | 'retro-arcade-80s' | 'fantasy-tavern' | 'corner-shop';
}

export interface RoomSeat {
  x: number;
  z: number;
  yaw: number;
  h: number;
  kind: 'bar' | 'table' | 'stool';
  activity?: GameActivity['id'];
}

export interface GameActivity {
  id: string;
  name: string;
  position: Point & { yaw: number };
  type: 'billiards' | 'air-hockey' | 'arcade-machine' | 'pinball' | 'claw-crane' | 'dining';
}

const PI = Math.PI;

/** Kitchen room: food prep, dining area, storage */
export const KITCHEN: RoomConfig = {
  id: 'kitchen',
  name: 'Кухня',
  description: 'Fully equipped kitchen with dining area',
  bounds: { x: -25, z: -5, w: 10, h: 8 },
  doorPos: { x: -20.5, z: 0, yaw: 0 },
  nav: new NavGrid(-28, -18, -8, 3, [
    { x: -24, z: -2, w: 6, d: 6 },
  ]),
  assets: [
    // From Cozy Home: kitchen appliances
    { model: 'kitchen-counter', x: -26, z: -6, yaw: 0, pack: 'cozy-home' },
    { model: 'kitchen-stove', x: -24, z: -6, yaw: 0, pack: 'cozy-home' },
    { model: 'kitchen-fridge', x: -22, z: -6, yaw: 0, pack: 'cozy-home' },
    { model: 'kitchen-sink', x: -20, z: -6, yaw: 0, pack: 'cozy-home' },
    // From Supermarket: storage and shelving
    { model: 'shelves-kitchen', x: -26.5, z: -4, yaw: PI / 2, pack: 'supermarket' },
    // Dining area with table from Cozy Home
    { model: 'dining-table', x: -23, z: -1, yaw: 0, pack: 'cozy-home' },
  ],
  seats: [
    // Dining chairs around table
    { x: -24, z: -1, yaw: 0, h: 0.46, kind: 'table' },
    { x: -22, z: -1, yaw: PI, h: 0.46, kind: 'table' },
    { x: -23, z: -0.3, yaw: PI / 2, h: 0.46, kind: 'table' },
    { x: -23, z: -1.7, yaw: -PI / 2, h: 0.46, kind: 'table' },
  ],
  activities: [
    { id: 'prepare', name: 'Готувати їжу', position: { x: -23, z: -6, yaw: 0 }, type: 'dining' },
    { id: 'dine', name: 'Пообідати', position: { x: -23, z: -1, yaw: 0 }, type: 'dining' },
  ],
};

/** Play room: billiards, air hockey, arcade games */
export const PLAYROOM: RoomConfig = {
  id: 'playroom',
  name: 'Ігрова кімната',
  description: 'Recreation room with billiards, air hockey, and arcade games',
  bounds: { x: -25, z: 4, w: 10, h: 10 },
  doorPos: { x: -20.5, z: 9, yaw: 0 },
  nav: new NavGrid(-28, -18, 2, 11, [
    { x: -24, z: 6, w: 6, d: 8 },
  ]),
  assets: [
    // Pool table - from Retro Arcade & 80s
    { model: 'pool-table', x: -23, z: 5, yaw: 0, pack: 'retro-arcade-80s' },
    // Air hockey table - Retro Arcade & 80s
    { model: 'air-hockey-table', x: -23, z: 8.5, yaw: 0, pack: 'retro-arcade-80s' },
    // Arcade cabinets - Retro Arcade & 80s
    { model: 'arcade-cabinet', x: -26, z: 5, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'arcade-cabinet', x: -26, z: 7, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'arcade-cabinet', x: -26, z: 9, yaw: 0, pack: 'retro-arcade-80s' },
    // Claw crane - Retro Arcade & 80s
    { model: 'claw-crane', x: -20, z: 5, yaw: 0, pack: 'retro-arcade-80s' },
    // Pinball machine - Retro Arcade & 80s
    { model: 'pinball-machine', x: -20, z: 8, yaw: 0, pack: 'retro-arcade-80s' },
    // Seating - from Suburban Neighborhood
    { model: 'stool', x: -24, z: 4, yaw: 0, pack: 'suburban-neighborhood' },
    { model: 'stool', x: -22, z: 4, yaw: 0, pack: 'suburban-neighborhood' },
  ],
  seats: [
    // Standing room around tables
    { x: -22.5, z: 4.2, yaw: PI, h: 0.76, kind: 'bar' },
    { x: -23.5, z: 4.2, yaw: PI, h: 0.76, kind: 'bar' },
    { x: -22.5, z: 9.2, yaw: PI, h: 0.76, kind: 'bar' },
    { x: -23.5, z: 9.2, yaw: PI, h: 0.76, kind: 'bar' },
  ],
  activities: [
    { id: 'pool', name: 'Гра в більярд', position: { x: -23, z: 5, yaw: 0 }, type: 'billiards' },
    { id: 'air-hockey', name: 'Аер-хокей', position: { x: -23, z: 8.5, yaw: 0 }, type: 'air-hockey' },
    { id: 'arcade-1', name: 'Аркадна гра', position: { x: -26, z: 5, yaw: PI / 2 }, type: 'arcade-machine' },
    { id: 'claw', name: 'Клешня', position: { x: -20, z: 5, yaw: PI / 2 }, type: 'claw-crane' },
    { id: 'pinball', name: 'Пінбол', position: { x: -20, z: 8, yaw: PI / 2 }, type: 'pinball' },
  ],
};

/** Billiards specialist room */
export const BILLIARDS: RoomConfig = {
  id: 'billiards',
  name: 'Більярдна',
  description: 'Dedicated billiards room with premium tables',
  bounds: { x: -25, z: 15, w: 10, h: 12 },
  doorPos: { x: -20.5, z: 20, yaw: 0 },
  nav: new NavGrid(-28, -18, 13, 24, [
    { x: -24, z: 18, w: 6, d: 10 },
  ]),
  assets: [
    // Multiple pool tables - from Retro Arcade & 80s / Fantasy Tavern
    { model: 'pool-table', x: -25, z: 16, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'pool-table', x: -21, z: 16, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'pool-table', x: -25, z: 20, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'pool-table', x: -21, z: 20, yaw: 0, pack: 'retro-arcade-80s' },
    // Foosball table from Retro Arcade & 80s
    { model: 'foosball-table', x: -23, z: 24, yaw: 0, pack: 'retro-arcade-80s' },
    // Bar counter for drinks - from Fantasy Tavern
    { model: 'bar-counter', x: -26.5, z: 18, yaw: PI / 2, pack: 'fantasy-tavern' },
    // Shelving for cue storage - from Fantasy Tavern
    { model: 'storage-shelves', x: -26.5, z: 21, yaw: PI / 2, pack: 'fantasy-tavern' },
    // Lighting - from Suburban Neighborhood
    { model: 'table-lamp', x: -25, z: 15, yaw: 0, pack: 'suburban-neighborhood' },
    { model: 'table-lamp', x: -21, z: 15, yaw: 0, pack: 'suburban-neighborhood' },
  ],
  seats: [
    // Standing positions around each table
    { x: -24, z: 15.5, yaw: 0, h: 0.76, kind: 'bar' },
    { x: -26, z: 15.5, yaw: 0, h: 0.76, kind: 'bar' },
    { x: -20, z: 15.5, yaw: 0, h: 0.76, kind: 'bar' },
    { x: -22, z: 15.5, yaw: 0, h: 0.76, kind: 'bar' },
    { x: -24, z: 19.5, yaw: 0, h: 0.76, kind: 'bar' },
    { x: -26, z: 19.5, yaw: 0, h: 0.76, kind: 'bar' },
    { x: -20, z: 19.5, yaw: 0, h: 0.76, kind: 'bar' },
    { x: -22, z: 19.5, yaw: 0, h: 0.76, kind: 'bar' },
    // Foosball standing
    { x: -23, z: 23.5, yaw: 0, h: 0.76, kind: 'bar' },
    { x: -23, z: 24.5, yaw: 0, h: 0.76, kind: 'bar' },
  ],
  activities: [
    { id: 'pool-1', name: 'Гра в більярд', position: { x: -25, z: 16, yaw: 0 }, type: 'billiards' },
    { id: 'pool-2', name: 'Гра в більярд', position: { x: -21, z: 16, yaw: 0 }, type: 'billiards' },
    { id: 'pool-3', name: 'Гра в більярд', position: { x: -25, z: 20, yaw: 0 }, type: 'billiards' },
    { id: 'pool-4', name: 'Гра в більярд', position: { x: -21, z: 20, yaw: 0 }, type: 'billiards' },
    { id: 'foosball', name: 'Настільний футбол', position: { x: -23, z: 24, yaw: 0 }, type: 'billiards' },
  ],
};

/** Arcade room: specialized arcade machines and claw cranes */
export const ARCADE: RoomConfig = {
  id: 'arcade',
  name: 'Аркада',
  description: 'Retro 80s arcade with classic games and prizes',
  bounds: { x: -25, z: 28, w: 10, h: 12 },
  doorPos: { x: -20.5, z: 33, yaw: 0 },
  nav: new NavGrid(-28, -18, 26, 39, [
    { x: -24, z: 31, w: 6, d: 10 },
  ]),
  assets: [
    // Arcade cabinets - Retro Arcade & 80s (arranged in rows)
    { model: 'arcade-cabinet', x: -26, z: 29, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'arcade-cabinet', x: -26, z: 31, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'arcade-cabinet', x: -26, z: 33, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'arcade-cabinet', x: -24, z: 29, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'arcade-cabinet', x: -24, z: 31, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'arcade-cabinet', x: -24, z: 33, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'arcade-cabinet', x: -22, z: 29, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'arcade-cabinet', x: -22, z: 31, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'arcade-cabinet', x: -22, z: 33, yaw: 0, pack: 'retro-arcade-80s' },
    // Claw cranes - Retro Arcade & 80s
    { model: 'claw-crane', x: -20, z: 29, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'claw-crane', x: -20, z: 31, yaw: 0, pack: 'retro-arcade-80s' },
    { model: 'claw-crane', x: -20, z: 33, yaw: 0, pack: 'retro-arcade-80s' },
    // Prize counter - from Corner Shop
    { model: 'prize-counter', x: -26.5, z: 35.5, yaw: 0, pack: 'corner-shop' },
    // Vending snacks - from Supermarket
    { model: 'vending-machine', x: -24.5, z: 35.5, yaw: 0, pack: 'supermarket' },
    { model: 'vending-machine', x: -22.5, z: 35.5, yaw: 0, pack: 'supermarket' },
    // Neon signs - Retro Arcade & 80s
    { model: 'neon-sign', x: -26.5, z: 28, yaw: 0, pack: 'retro-arcade-80s' },
  ],
  seats: [
    // Standing room for arcade players
    { x: -26, z: 28.5, yaw: 0, h: 0.76, kind: 'bar' },
    { x: -24, z: 28.5, yaw: 0, h: 0.76, kind: 'bar' },
    { x: -22, z: 28.5, yaw: 0, h: 0.76, kind: 'bar' },
    { x: -20, z: 28.5, yaw: 0, h: 0.76, kind: 'bar' },
  ],
  activities: [
    { id: 'arcade-1', name: 'Аркадна гра', position: { x: -26, z: 29, yaw: PI / 2 }, type: 'arcade-machine' },
    { id: 'arcade-2', name: 'Аркадна гра', position: { x: -26, z: 31, yaw: PI / 2 }, type: 'arcade-machine' },
    { id: 'arcade-3', name: 'Аркадна гра', position: { x: -26, z: 33, yaw: PI / 2 }, type: 'arcade-machine' },
    { id: 'arcade-4', name: 'Аркадна гра', position: { x: -24, z: 29, yaw: PI / 2 }, type: 'arcade-machine' },
    { id: 'arcade-5', name: 'Аркадна гра', position: { x: -24, z: 31, yaw: PI / 2 }, type: 'arcade-machine' },
    { id: 'arcade-6', name: 'Аркадна гра', position: { x: -24, z: 33, yaw: PI / 2 }, type: 'arcade-machine' },
    { id: 'arcade-7', name: 'Аркадна гра', position: { x: -22, z: 29, yaw: PI / 2 }, type: 'arcade-machine' },
    { id: 'arcade-8', name: 'Аркадна гра', position: { x: -22, z: 31, yaw: PI / 2 }, type: 'arcade-machine' },
    { id: 'arcade-9', name: 'Аркадна гра', position: { x: -22, z: 33, yaw: PI / 2 }, type: 'arcade-machine' },
    { id: 'claw-1', name: 'Клешня', position: { x: -20, z: 29, yaw: PI / 2 }, type: 'claw-crane' },
    { id: 'claw-2', name: 'Клешня', position: { x: -20, z: 31, yaw: PI / 2 }, type: 'claw-crane' },
    { id: 'claw-3', name: 'Клешня', position: { x: -20, z: 33, yaw: PI / 2 }, type: 'claw-crane' },
  ],
};

/** Map of all available rooms */
export const ALL_ROOMS: Record<RoomType, RoomConfig> = {
  kitchen: KITCHEN,
  playroom: PLAYROOM,
  billiards: BILLIARDS,
  arcade: ARCADE,
};

/** Room navigation shortcuts */
export const ROOM_DOORS: Record<RoomType, Point & { yaw: number }> = {
  kitchen: KITCHEN.doorPos,
  playroom: PLAYROOM.doorPos,
  billiards: BILLIARDS.doorPos,
  arcade: ARCADE.doorPos,
};
