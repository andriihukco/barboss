import { DEFAULT_LAYOUTS } from './floor-designs';
import { sanitizeLayout, type FloorLayout } from './floor-layout';

export type CustomFloor = 'upper' | 'basement';
export type Wallpaper = 'plain' | 'stripe' | 'diamond' | 'panel';
export type FloorTexture = 'flagstone' | 'oak' | 'checker';

export interface FloorStyle {
  wall: string;
  trim: string;
  ceiling: string;
  wallpaper: Wallpaper;
  floorTexture: FloorTexture;
}

/** Version 1 had only the colours and a furniture swap list; version 2 also carries the plan of each floor. Version 1 is still read: it gets the built-in plans. */
export interface InteriorConfig {
  version: 2;
  floors: Record<CustomFloor, FloorStyle>;
  layouts: Record<CustomFloor, FloorLayout>;
}

export const DEFAULT_INTERIOR_CONFIG: InteriorConfig = {
  version: 2,
  floors: {
    upper: { wall: '#527b74', trim: '#c79a4e', ceiling: '#d8cbb1', wallpaper: 'plain', floorTexture: 'flagstone' },
    basement: { wall: '#4d5964', trim: '#b08c54', ceiling: '#333a43', wallpaper: 'plain', floorTexture: 'flagstone' },
  },
  layouts: DEFAULT_LAYOUTS,
};

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const WALLPAPERS: Wallpaper[] = ['plain', 'stripe', 'diamond', 'panel'];
const FLOOR_TEXTURES: FloorTexture[] = ['flagstone', 'oak', 'checker'];

function color(value: unknown): string {
  if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) throw new Error('bad_interior_settings');
  return value.toLowerCase();
}

/** Checks the look of one floor or room. Throws `bad_interior_settings`. */
export function sanitizeFloorStyle(source: unknown): FloorStyle {
  if (!isRecord(source) || !WALLPAPERS.includes(source.wallpaper as Wallpaper) || !FLOOR_TEXTURES.includes(source.floorTexture as FloorTexture)) throw new Error('bad_interior_settings');
  return { wall: color(source.wall), trim: color(source.trim), ceiling: color(source.ceiling), wallpaper: source.wallpaper as Wallpaper, floorTexture: source.floorTexture as FloorTexture };
}

/** Validate saved settings at both the HTTP boundary and before applying a live update. */
export function sanitizeInteriorConfig(value: unknown): InteriorConfig {
  if (!isRecord(value) || (value.version !== 1 && value.version !== 2) || !isRecord(value.floors)) throw new Error('bad_interior_settings');
  const floors = {} as Record<CustomFloor, FloorStyle>, layouts = {} as Record<CustomFloor, FloorLayout>, drawn = value.version === 2 && isRecord(value.layouts) ? value.layouts : null;
  for (const id of ['upper', 'basement'] as const) {
    floors[id] = sanitizeFloorStyle(value.floors[id]);
    layouts[id] = drawn ? sanitizeLayout(drawn[id]) : DEFAULT_LAYOUTS[id];
  }
  return { version: 2, floors, layouts };
}
