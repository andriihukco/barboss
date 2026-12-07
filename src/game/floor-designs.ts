import { linkKey, type FloorId, type FloorLayout, type LayoutProp, type Side } from './floor-layout';

type Cell = [col: number, row: number];
/** model, cell, wall (or `c` for the middle of the cell), then slide along the wall, distance from the wall and quarter turns. */
type P = [model: string, col: number, row: number, side: Side, shift?: number, inward?: number, turn?: number];

/** Rooms are lists of cells (the first one carries the sign); cells of one room are open to each other, `doors` join rooms. */
function design(prefix: string, rooms: [name: string, cells: Cell[]][], doors: [Cell, Cell][], props: P[]): FloorLayout {
  const layout: FloorLayout = { names: {}, links: {}, props: [] };
  const link = ([c1, r1]: Cell, [c2, r2]: Cell, kind: 'door' | 'open') => { layout.links[r1 === r2 ? linkKey(Math.min(c1, c2), r1, 'e') : linkKey(c1, Math.min(r1, r2), 's')] = kind; };
  for (const [name, cells] of rooms) {
    layout.names[`${cells[0][0]},${cells[0][1]}`] = name;
    for (const a of cells) for (const b of cells) if ((a[0] - b[0] === 1 && a[1] === b[1]) || (a[1] - b[1] === 1 && a[0] === b[0])) link(a, b, 'open');
  }
  for (const [a, b] of doors) link(a, b, 'door');
  layout.props = props.map(([model, col, row, side, shift = 0, inward = 0, turn = 0], i): LayoutProp => ({ id: `${prefix}${i + 1}`, model, col, row, side, shift, inward, turn }));
  return layout;
}

/*
 * Each floor is a small labyrinth: a corridor winds from the stairs round the floor, and four rooms open off it, some also into each other,
 * so there is more than one way round. Upstairs the corridor is a gallery that circles the whole floor; in the cellar a tunnel snakes down it.
 */
const UPPER = design('u', [
  ['Галерея', [[3, 0], [2, 0], [1, 0], [0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0], [5, 0], [4, 0]]],
  ['Бібліотека', [[1, 1], [2, 1], [1, 2], [2, 2]]], ['Вітальня', [[3, 1], [4, 1], [5, 1]]],
  ['Салон', [[3, 2], [4, 2], [5, 2], [3, 3], [4, 3], [5, 3]]], ['Музична кімната', [[1, 3], [2, 3]]],
], [
  [[0, 2], [1, 2]], [[4, 0], [4, 1]], [[6, 3], [5, 3]], [[1, 4], [1, 3]],
  [[1, 2], [1, 3]], [[4, 1], [4, 2]],
], [
  // Галерея
  ['carpet', 3, 0, 'c'], ['coat-stand', 2, 0, 'n', 0.8], ['coat-stand', 4, 0, 'n', -0.8], ['torchiere-lamp', 1, 0, 'n'], ['parlour-plant', 0, 0, 'n', -1.1],
  ['shelf-unit', 0, 1, 'w'], ['lobby-sofa', 0, 3, 'w'], ['floor-planter', 0, 4, 's', -1.1],
  ['shelf-unit', 2, 4, 's'], ['lobby-sofa', 3, 4, 's'], ['shelf-unit', 4, 4, 's'], ['parlour-plant', 6, 4, 's', 1.1],
  ['armchair', 6, 2, 'e'], ['torchiere-lamp', 6, 1, 'e'], ['floor-planter', 6, 0, 'n', 1.1], ['upright-cabinet', 5, 0, 'n'],
  // Бібліотека
  ['back-shelf', 1, 1, 'n'], ['back-shelf', 2, 1, 'n'], ['shelf-unit', 2, 1, 'e'], ['shelf-unit', 2, 2, 'e'], ['torchiere-lamp', 1, 1, 'w', -1],
  ['lobby-table', 2, 2, 'c', 0, -0.2], ['armchair', 2, 2, 'c', 0, 0.65, 0], ['parlour-plant', 2, 2, 's', 1.1],
  // Вітальня
  ['manor-fireplace', 3, 1, 'w'], ['armchair', 3, 1, 's', 0.3], ['lobby-sofa', 5, 1, 'e'], ['lobby-table', 5, 1, 'e', 0, 1], ['parlour-plant', 5, 1, 's', 1.1], ['floor-planter', 5, 1, 'n', 1.1],
  // Салон
  ['grand-piano', 3, 3, 's'], ['shelf-unit', 3, 2, 'w'], ['parlour-plant', 3, 2, 'n', -1.1], ['lobby-sofa', 5, 2, 'e'], ['lobby-table', 5, 2, 'e', 0, 1],
  ['lobby-table', 4, 3, 'c', 0, 0.3], ['armchair', 4, 3, 'c', 0, 1.15, 0], ['floor-planter', 5, 3, 's', 0.9],
  // Музична кімната
  ['hifi-stack', 2, 3, 'e'], ['music-box', 2, 3, 'n'], ['armchair', 1, 3, 'w'], ['pa-speaker', 2, 3, 's', 0.9],
]);

const BASEMENT = design('b', [
  ['Тунель', [[3, 0], [2, 0], [1, 0], [0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [6, 3], [6, 4], [5, 4], [4, 4], [3, 4]]],
  ['Винний льох', [[4, 0], [5, 0], [6, 0], [4, 1], [5, 1], [6, 1]]], ['Сховище', [[1, 1], [2, 1], [3, 1]]],
  ['Дегустаційна зала', [[0, 3], [1, 3], [2, 3], [0, 4], [1, 4], [2, 4]]], ['Кімната відпочинку', [[3, 3], [4, 3], [5, 3]]],
], [
  [[4, 2], [4, 1]], [[2, 2], [2, 1]], [[0, 2], [0, 3]], [[3, 4], [3, 3]],
  [[3, 1], [4, 1]], [[2, 3], [3, 3]],
], [
  // Тунель
  ['coat-stand', 2, 0, 'n'], ['torchiere-lamp', 0, 0, 'n', -1], ['vending-machine', 0, 1, 'w'], ['shelf-unit', 3, 2, 'n'], ['upright-cabinet', 6, 2, 'e'],
  ['shelf-unit', 6, 4, 's'], ['torchiere-lamp', 4, 4, 's', 1], ['floor-planter', 3, 4, 'w'],
  // Винний льох
  ['back-shelf', 4, 0, 'n'], ['back-shelf', 5, 0, 'n'], ['back-shelf', 6, 0, 'n'], ['shelf-unit', 6, 0, 'e'], ['shelf-unit', 6, 1, 'e'], ['shelf-unit', 4, 0, 'w'],
  ['bistro-table', 5, 1, 'c', 0, -0.2], ['bistro-chair', 5, 1, 'c', 0, -0.75, 2], ['bistro-table', 5, 0, 'c', 0, 0.3], ['bistro-chair', 5, 0, 'c', 0, 0.85, 0],
  // Сховище
  ['shelf-unit', 1, 1, 'w'], ['upright-cabinet', 1, 1, 'n'], ['shelf-unit', 3, 1, 'n'], ['medicine-cabinet', 1, 1, 's'], ['shelf-unit', 3, 1, 's'],
  // Дегустаційна зала
  ['back-shelf', 1, 4, 's'], ['back-shelf', 2, 4, 's'], ['shelf-unit', 0, 4, 'w'], ['fridge-cooler', 2, 3, 'n'],
  ['bistro-table', 1, 3, 'c', 0, 0.3], ['bistro-chair', 1, 3, 'c', 0, 0.85, 0], ['bistro-table', 2, 4, 'c', 0, -0.4], ['bistro-chair', 2, 4, 'c', 0, -0.95, 2],
  // Кімната відпочинку
  ['lobby-sofa', 5, 3, 'e'], ['lobby-table', 5, 3, 'e', 0, 1], ['hifi-stack', 4, 3, 'n'], ['armchair', 4, 3, 's'], ['torchiere-lamp', 3, 3, 'w', -1],
]);

export const DEFAULT_LAYOUTS: Record<FloorId, FloorLayout> = { upper: UPPER, basement: BASEMENT };
