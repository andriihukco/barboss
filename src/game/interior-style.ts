import { floorPlan } from './interior';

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

export interface InteriorConfig {
  version: 1;
  floors: Record<CustomFloor, FloorStyle>;
  furniture: Record<string, string>;
}

export const DEFAULT_INTERIOR_CONFIG: InteriorConfig = {
  version: 1,
  floors: {
    upper: { wall: '#527b74', trim: '#c79a4e', ceiling: '#d8cbb1', wallpaper: 'plain', floorTexture: 'flagstone' },
    basement: { wall: '#4d5964', trim: '#b08c54', ceiling: '#333a43', wallpaper: 'plain', floorTexture: 'flagstone' },
  },
  furniture: {},
};

const ASSET_LABELS: Record<string, string> = {
  'manor-fireplace': 'Камін',
  'grand-piano': 'Рояль',
  'shelf-unit': 'Стелаж',
  'back-shelf': 'Настінна полиця',
  'upright-cabinet': 'Шафа',
  'medicine-cabinet': 'Медична шафа',
  'coat-stand': 'Вішак',
  'hifi-stack': 'Музичний центр',
  'lobby-sofa': 'Диван на 2 місця',
  'lobby-sofa-3': 'Диван на 3 місця',
  armchair: 'Крісло',
  'retro-chair': 'Ретро-крісло',
  'bistro-chair': 'Стілець',
  'bar-stool': 'Барний стілець',
  'parlour-plant': 'Кімнатна рослина',
  'floor-planter': 'Велика рослина',
  'planter-box': 'Довгий вазон',
  'office-aquarium': 'Акваріум',
  'torchiere-lamp': 'Торшер',
  'mood-lamp': 'Настільна лампа',
  'ash-urn': 'Попільничка',
  'lobby-table': 'Журнальний столик',
  'bistro-table': 'Круглий столик',
  'soda-fountain': 'Содовий фонтан',
  'espresso-machine': 'Кавоварка',
  'music-box': 'Музичний автомат',
  carpet: 'Килим',
  'carpet-blue': 'Синій килим',
};

const ALTERNATIVES: Record<string, string[]> = {
  'manor-fireplace': ['manor-fireplace', 'grand-piano'],
  'shelf-unit': ['shelf-unit', 'back-shelf', 'medicine-cabinet', 'hifi-stack'],
  'lobby-sofa': ['lobby-sofa', 'lobby-sofa-3', 'armchair', 'retro-chair'],
  armchair: ['armchair', 'retro-chair', 'bistro-chair', 'bar-stool'],
  'parlour-plant': ['parlour-plant', 'floor-planter', 'office-aquarium', 'planter-box'],
  'floor-planter': ['floor-planter', 'parlour-plant', 'office-aquarium', 'planter-box'],
  'upright-cabinet': ['upright-cabinet', 'shelf-unit', 'medicine-cabinet', 'back-shelf'],
  'medicine-cabinet': ['medicine-cabinet', 'shelf-unit', 'back-shelf', 'coat-stand'],
  'back-shelf': ['back-shelf', 'shelf-unit', 'medicine-cabinet', 'hifi-stack'],
  'torchiere-lamp': ['torchiere-lamp', 'mood-lamp', 'coat-stand', 'ash-urn', 'hifi-stack'],
  'lobby-table': ['lobby-table', 'bistro-table', 'soda-fountain', 'espresso-machine'],
  carpet: ['carpet', 'carpet-blue'],
};

const ROOM_LABELS: Record<string, string> = {
  'upper-3-1': 'Бібліотека',
  'upper-5-3': 'Зала відпочинку',
  'upper-1-4': 'Гостьова',
  'upper-5-0': 'Кабінет',
  'basement-3-1': 'Винний льох',
  'basement-5-3': 'Сховище',
  'basement-1-4': 'Комора',
  'basement-5-0': 'Стара шахта',
};

export interface FurnitureSlot {
  id: string;
  floor: CustomFloor;
  room: string;
  roomLabel: string;
  label: string;
  model: string;
  options: string[];
}

export const FURNITURE_SLOTS: FurnitureSlot[] = (['upper', 'basement'] as const).flatMap((floor) =>
  floorPlan(floor).props.map((prop) => {
    const options = ALTERNATIVES[prop.model] ?? [prop.model];
    return {
      id: prop.id,
      floor,
      room: prop.room,
      roomLabel: ROOM_LABELS[prop.room] ?? prop.room,
      label: ASSET_LABELS[prop.model] ?? prop.model,
      model: prop.model,
      options,
    };
  }),
);

const slotById = new Map(FURNITURE_SLOTS.map((slot) => [slot.id, slot]));
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const WALLPAPERS: Wallpaper[] = ['plain', 'stripe', 'diamond', 'panel'];
const FLOOR_TEXTURES: FloorTexture[] = ['flagstone', 'oak', 'checker'];

function color(value: unknown): string {
  if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) throw new Error('bad_interior_settings');
  return value.toLowerCase();
}

/** Validate saved settings at both the HTTP boundary and before applying a live update. */
export function sanitizeInteriorConfig(value: unknown): InteriorConfig {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.floors) || !isRecord(value.furniture)) throw new Error('bad_interior_settings');
  const floors = {} as Record<CustomFloor, FloorStyle>;
  for (const id of ['upper', 'basement'] as const) {
    const source = value.floors[id];
    if (!isRecord(source) || !WALLPAPERS.includes(source.wallpaper as Wallpaper) || !FLOOR_TEXTURES.includes(source.floorTexture as FloorTexture)) throw new Error('bad_interior_settings');
    floors[id] = {
      wall: color(source.wall),
      trim: color(source.trim),
      ceiling: color(source.ceiling),
      wallpaper: source.wallpaper as Wallpaper,
      floorTexture: source.floorTexture as FloorTexture,
    };
  }
  const furniture: Record<string, string> = {};
  for (const [id, model] of Object.entries(value.furniture)) {
    const slot = slotById.get(id);
    if (!slot || typeof model !== 'string' || !slot.options.includes(model)) throw new Error('bad_interior_settings');
    if (model !== slot.model) furniture[id] = model;
  }
  return { version: 1, floors, furniture };
}
