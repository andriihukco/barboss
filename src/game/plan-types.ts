/** What the admin can change in the hall plan. It is stored as edits on top of the built-in layout, so "reset" is always possible. */
export type DoorMaterial = 'open' | 'wood' | 'oak' | 'metal' | 'glass' | 'frosted' | 'frame';
export const DOOR_MATERIALS: DoorMaterial[] = ['open', 'wood', 'oak', 'metal', 'glass', 'frosted', 'frame'];
export const DOOR_NAMES: Record<DoorMaterial, string> = { open: 'Без дверей (прохід)', wood: 'Дерев’яні', oak: 'Темний дуб', metal: 'Металеві', glass: 'Скляні', frosted: 'Матове скло', frame: 'Лише рамка' };

export interface PlanPose { x: number; z: number; yaw: number }
export interface PlanAdded extends PlanPose { id: string; model: string }
export interface PlanConfig {
  version: 1;
  /** Built-in items taken away, by item id. */
  removed: string[];
  /** Built-in items put somewhere else. */
  moved: Record<string, PlanPose>;
  /** Built-in items changed to another model of the same kind. */
  swapped: Record<string, string>;
  added: PlanAdded[];
  /** Material of the door in each doorway; a doorway not listed stays open. */
  doors: Record<string, DoorMaterial>;
}
export const EMPTY_PLAN: PlanConfig = { version: 1, removed: [], moved: {}, swapped: {}, added: [], doors: {} };

export type Kind = 'seat' | 'table' | 'game' | 'music' | 'decor' | 'storage' | 'wall';
export interface CatalogItem { model: string; label: string; kind: Kind; /** Floor size: width, depth. */ size: [number, number]; /** Height above the floor for things that hang. */ y?: number }
export const KIND_NAMES: Record<Kind, string> = { seat: 'Сидіння', table: 'Столи', game: 'Ігри та автомати', music: 'Музика', decor: 'Декор і рослини', storage: 'Шафи й холодильники', wall: 'Стіни та килими' };

/** Everything the admin may put in the hall. Sizes are the ground size of each model. */
export const CATALOG: CatalogItem[] = [
  { model: 'bistro-chair', label: 'Стілець', kind: 'seat', size: [0.34, 0.34] },
  { model: 'bar-stool', label: 'Барний стілець', kind: 'seat', size: [0.34, 0.34] },
  { model: 'armchair', label: 'Крісло', kind: 'seat', size: [0.8, 0.84] },
  { model: 'retro-chair', label: 'Ретро-крісло', kind: 'seat', size: [0.88, 0.9] },
  { model: 'lobby-sofa', label: 'Диван на 2 місця', kind: 'seat', size: [1.72, 0.84] },
  { model: 'lobby-sofa-3', label: 'Диван на 3 місця', kind: 'seat', size: [2.42, 0.84] },
  { model: 'bistro-table', label: 'Круглий столик', kind: 'table', size: [0.6, 0.6] },
  { model: 'lobby-table', label: 'Журнальний столик', kind: 'table', size: [1, 0.55] },
  { model: 'pool-table', label: 'Більярд', kind: 'game', size: [2.25, 1.3] },
  { model: 'air-hockey-table', label: 'Аерохокей', kind: 'game', size: [1.22, 2.38] },
  { model: 'foosball-table', label: 'Настільний футбол', kind: 'game', size: [1.47, 1.35] },
  { model: 'pinball-machine', label: 'Пінбол', kind: 'game', size: [0.78, 1.4] },
  { model: 'upright-cabinet', label: 'Аркадний автомат', kind: 'game', size: [0.68, 0.88] },
  { model: 'claw-crane', label: 'Кран з іграшками', kind: 'game', size: [0.95, 1] },
  { model: 'gumball-machine', label: 'Жувачковий автомат', kind: 'game', size: [0.44, 0.42] },
  { model: 'grand-piano', label: 'Рояль', kind: 'music', size: [1.5, 2] },
  { model: 'music-box', label: 'Музичний автомат', kind: 'music', size: [0.86, 0.66] },
  { model: 'hifi-stack', label: 'Музичний центр', kind: 'music', size: [0.52, 0.48] },
  { model: 'pa-speaker', label: 'Колонка', kind: 'music', size: [0.5, 0.5] },
  { model: 'manor-fireplace', label: 'Камін', kind: 'decor', size: [2.1, 0.8] },
  { model: 'parlour-plant', label: 'Кімнатна рослина', kind: 'decor', size: [0.5, 0.5] },
  { model: 'floor-planter', label: 'Велика рослина', kind: 'decor', size: [0.5, 0.5] },
  { model: 'planter-box', label: 'Довгий вазон', kind: 'decor', size: [1.67, 0.64] },
  { model: 'office-aquarium', label: 'Акваріум', kind: 'decor', size: [1.01, 0.42] },
  { model: 'torchiere-lamp', label: 'Торшер', kind: 'decor', size: [0.37, 0.37] },
  { model: 'mood-lamp', label: 'Настільна лампа', kind: 'decor', size: [0.16, 0.16] },
  { model: 'coat-stand', label: 'Вішак', kind: 'decor', size: [0.4, 0.4] },
  { model: 'ash-urn', label: 'Попільничка', kind: 'decor', size: [0.3, 0.3] },
  { model: 'popcorn', label: 'Попкорн-апарат', kind: 'decor', size: [0.6, 0.52] },
  { model: 'flower-stand', label: 'Квіткова підставка', kind: 'decor', size: [1.44, 0.71] },
  { model: 'fridge-cooler', label: 'Холодильник', kind: 'storage', size: [1.6, 0.87] },
  { model: 'vending-machine', label: 'Торговий автомат', kind: 'storage', size: [0.9, 0.84] },
  { model: 'shelf-unit', label: 'Стелаж', kind: 'storage', size: [1.2, 0.45] },
  { model: 'medicine-cabinet', label: 'Шафка', kind: 'storage', size: [1.02, 0.46] },
  { model: 'carpet', label: 'Килим', kind: 'wall', size: [2, 3.11] },
  { model: 'carpet-blue', label: 'Синій килим', kind: 'wall', size: [2, 3.11] },
  { model: 'framed-art', label: 'Картина на стіну', kind: 'wall', size: [0.9, 0.1], y: 1.75 },
  { model: 'doghouse', label: 'Будка', kind: 'decor', size: [1.04, 1.22] },
  // From the Poly Molly packs «70s Disco Club» and «2000s Internet Cafe» (scripts/models.json).
  { model: 'tub-chair', label: 'Оксамитове крісло', kind: 'seat', size: [0.73, 0.73] },
  { model: 'disco-bar-stool', label: 'Диско-стілець', kind: 'seat', size: [0.51, 0.49] },
  { model: 'velvet-pouf', label: 'Круглий пуф', kind: 'seat', size: [0.52, 0.52] },
  { model: 'velvet-pouf-cube', label: 'Квадратний пуф', kind: 'seat', size: [0.47, 0.47] },
  { model: 'velvet-pouf-mushroom', label: 'Пуф-грибок', kind: 'seat', size: [0.51, 0.51] },
  { model: 'cube-stool', label: 'Табурет-куб', kind: 'seat', size: [0.45, 0.45] },
  { model: 'lounge-table', label: 'Лаунж-столик', kind: 'table', size: [0.78, 0.78] },
  { model: 'dj-booth', label: 'Діджейський пульт', kind: 'music', size: [2.4, 1.49] },
  { model: 'tower-speaker', label: 'Колонка-стовпчик', kind: 'music', size: [0.28, 0.33] },
  { model: 'tulip-planter', label: 'Рослина у вазі', kind: 'decor', size: [0.85, 0.94] },
  { model: 'a-board', label: 'Дошка меню', kind: 'decor', size: [0.64, 0.54] },
  { model: 'lan-snacks', label: 'Піца й напої', kind: 'decor', size: [0.4, 0.4] },
  { model: 'mirror-ball', label: 'Дзеркальна куля', kind: 'decor', size: [0.45, 0.45], y: 2.7 },
  { model: 'carpet-swirl', label: 'Килим із завитками', kind: 'wall', size: [2, 2] },
  { model: 'carpet-checker', label: 'Шахова підлога', kind: 'wall', size: [2, 2] },
  { model: 'poster-frame', label: 'Постер у рамці', kind: 'wall', size: [0.62, 0.03], y: 1.3 },
  { model: 'poster-pinned', label: 'Постер на кнопках', kind: 'wall', size: [0.6, 0.02], y: 1.3 },
  { model: 'poster-banner', label: 'Банер', kind: 'wall', size: [0.63, 0.04], y: 1.2 },
  { model: 'globe-sconce', label: 'Бра з трьома кулями', kind: 'wall', size: [0.44, 0.25], y: 1.8 },
  { model: 'globe-sconce-single', label: 'Бра з кулею', kind: 'wall', size: [0.21, 0.3], y: 1.8 },
  { model: 'globe-sconce-sunburst', label: 'Бра-сонце', kind: 'wall', size: [0.4, 0.15], y: 1.8 },
];
export const CATALOG_BY_MODEL = new Map(CATALOG.map((c) => [c.model, c]));
/** Models that may replace one another: same kind. */
export const sameKind = (a: string, b: string): boolean => !!CATALOG_BY_MODEL.get(a) && CATALOG_BY_MODEL.get(a)!.kind === CATALOG_BY_MODEL.get(b)?.kind;
export const TABLE_MODELS = new Set(['bistro-table', 'lobby-table', 'lounge-table']);
/** What a guest can sit on, and where (across, along, height of the seat). */
export const SEATS_OF: Record<string, [number, number, number][]> = {
  'bistro-chair': [[0, 0.02, 0.46]], 'bar-stool': [[0, 0, 0.76]], armchair: [[0, 0.06, 0.52]], 'retro-chair': [[0, 0.08, 0.44]],
  'lobby-sofa': [[-0.4, 0.06, 0.52], [0.4, 0.06, 0.52]], 'lobby-sofa-3': [[-0.75, 0.06, 0.52], [0, 0.06, 0.52], [0.75, 0.06, 0.52]],
  // Heights from the models' seat sockets.
  'tub-chair': [[0, 0.04, 0.42]], 'disco-bar-stool': [[0, 0, 0.76]], 'velvet-pouf': [[0, 0, 0.42]], 'velvet-pouf-cube': [[0, 0, 0.42]], 'velvet-pouf-mushroom': [[0, 0, 0.42]], 'cube-stool': [[0, 0, 0.46]],
};
