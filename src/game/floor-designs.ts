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

const UPPER = design('u', [
  ['Хол', [[3, 0], [2, 0], [4, 0]]], ['Гардероб', [[0, 0], [1, 0]]], ['Кабінет', [[5, 0], [6, 0]]],
  ['Бібліотека', [[3, 1], [2, 1], [4, 1]]], ['Затишна кімната', [[0, 1], [1, 1], [0, 2], [1, 2]]], ['Зала відпочинку', [[5, 1], [6, 1], [5, 2], [6, 2]]],
  ['Вітальня', [[3, 2], [2, 2], [4, 2]]], ['Гостьова', [[0, 3], [1, 3], [0, 4], [1, 4]]],
  ['Салон', [[3, 3], [2, 3], [4, 3], [2, 4], [3, 4], [4, 4]]], ['Музична кімната', [[5, 3], [6, 3], [5, 4], [6, 4]]],
], [
  [[1, 0], [2, 0]], [[4, 0], [5, 0]], [[3, 0], [3, 1]], [[1, 1], [2, 1]], [[4, 1], [5, 1]], [[3, 1], [3, 2]], [[1, 2], [2, 2]], [[4, 2], [5, 2]],
  [[3, 2], [3, 3]], [[1, 3], [2, 3]], [[4, 3], [5, 3]], [[0, 0], [0, 1]], [[0, 2], [0, 3]], [[6, 0], [6, 1]], [[6, 2], [6, 3]],
], [
  // Хол
  ['coat-stand', 2, 0, 'n', 0.6], ['torchiere-lamp', 2, 0, 'n', -0.3], ['coat-stand', 4, 0, 'n', -0.6], ['torchiere-lamp', 4, 0, 'n', 1],
  ['lobby-sofa', 2, 0, 's', 0], ['lobby-table', 2, 0, 's', 0, 0.95], ['lobby-sofa', 4, 0, 's', 0], ['lobby-table', 4, 0, 's', 0, 0.95],
  ['floor-planter', 2, 0, 'w', -1.1], ['parlour-plant', 4, 0, 'e', 1.1], ['carpet', 3, 0, 'c'],
  // Гардероб
  ['shelf-unit', 0, 0, 'n'], ['shelf-unit', 1, 0, 'n'], ['torchiere-lamp', 0, 0, 'w', -1], ['coat-stand', 1, 0, 's', 0.9], ['floor-planter', 1, 0, 'e', -1.1],
  // Кабінет
  ['shelf-unit', 5, 0, 'n'], ['back-shelf', 6, 0, 'n'], ['upright-cabinet', 6, 0, 'e', 0], ['lobby-table', 6, 0, 'c', -0.2, 0.3], ['armchair', 6, 0, 'c', -0.2, -0.55, 0], ['parlour-plant', 5, 0, 's', -1.1],
  // Бібліотека
  ['back-shelf', 2, 1, 'n'], ['shelf-unit', 4, 1, 'n'], ['shelf-unit', 2, 1, 's'], ['back-shelf', 4, 1, 's'], ['lobby-table', 3, 1, 'c', 0, 0, 0], ['armchair', 3, 1, 'c', -1.1, 0.05, 1], ['armchair', 3, 1, 'c', 1.1, 0.05, 3], ['carpet-blue', 3, 1, 'c'],
  // Затишна кімната
  ['lobby-sofa-3', 0, 1, 'w', 0.6], ['armchair', 0, 2, 'w', -0.3], ['shelf-unit', 1, 1, 'n', 0.2], ['parlour-plant', 1, 2, 's', 0.9], ['lobby-table', 0, 1, 'w', 0.2, 1],
  // Зала відпочинку
  ['lobby-sofa', 6, 1, 'e'], ['lobby-sofa', 6, 2, 'e'], ['lobby-table', 6, 1, 'e', 0.8, 1], ['shelf-unit', 5, 1, 'n', 0.3], ['manor-fireplace', 5, 2, 's', 0.3], ['parlour-plant', 5, 2, 'w', -1.1],
  // Вітальня
  ['manor-fireplace', 2, 2, 's', 0.4], ['lobby-sofa', 4, 2, 's'], ['armchair', 2, 2, 'n', 0.3], ['armchair', 4, 2, 'n', -0.3], ['parlour-plant', 2, 2, 'w', -1.1], ['floor-planter', 4, 2, 'e', -1.1],
  // Гостьова
  ['lobby-sofa-3', 0, 3, 'w', 0.3], ['armchair', 0, 4, 'w'], ['shelf-unit', 0, 4, 's', 0.2], ['shelf-unit', 1, 4, 's', -0.2], ['upright-cabinet', 1, 3, 'n', -0.7], ['torchiere-lamp', 0, 3, 'n', -1.1], ['parlour-plant', 1, 4, 'e', 0.9],
  // Салон
  ['grand-piano', 3, 4, 's'], ['lobby-sofa', 2, 4, 's', 0.3], ['lobby-sofa', 4, 4, 's', -0.3], ['shelf-unit', 2, 3, 'n'], ['shelf-unit', 4, 3, 'n'], ['floor-planter', 2, 4, 'w', 0.9], ['parlour-plant', 4, 4, 'e', 0.9],
  ['lobby-table', 3, 3, 'c', -1.1, 0.3], ['armchair', 3, 3, 'c', -1.1, 1.15, 0], ['lobby-table', 3, 3, 'c', 1.1, 0.3], ['armchair', 3, 3, 'c', 1.1, 1.15, 0],
  // Музична кімната
  ['upright-cabinet', 6, 3, 'e', 0.5], ['pa-speaker', 6, 4, 'e'], ['music-box', 5, 4, 's'], ['armchair', 6, 4, 's'], ['shelf-unit', 5, 3, 'n'], ['parlour-plant', 5, 4, 'w', 0.9], ['hifi-stack', 5, 3, 'n', 1],
]);

const BASEMENT = design('b', [
  ['Передпокій', [[3, 0], [2, 0], [4, 0]]], ['Комора', [[0, 0], [1, 0]]], ['Котельня', [[5, 0], [6, 0]]],
  ['Винний льох', [[3, 1], [2, 1], [4, 1], [2, 2], [3, 2], [4, 2]]], ['Сховище', [[0, 1], [1, 1], [0, 2], [1, 2]]], ['Стара шахта', [[5, 1], [6, 1], [5, 2], [6, 2]]],
  ['Склад', [[0, 3], [1, 3], [0, 4], [1, 4]]], ['Дегустаційна зала', [[3, 3], [2, 3], [4, 3], [2, 4], [3, 4], [4, 4]]], ['Кімната відпочинку', [[5, 3], [6, 3], [5, 4], [6, 4]]],
], [
  [[1, 0], [2, 0]], [[4, 0], [5, 0]], [[3, 0], [3, 1]], [[1, 1], [2, 1]], [[4, 1], [5, 1]], [[3, 2], [3, 3]], [[1, 3], [2, 3]], [[4, 3], [5, 3]],
  [[0, 0], [0, 1]], [[0, 2], [0, 3]], [[6, 0], [6, 1]], [[6, 2], [6, 3]],
], [
  // Передпокій
  ['coat-stand', 2, 0, 'n', 0.5], ['torchiere-lamp', 2, 0, 'n', -1], ['coat-stand', 4, 0, 'n', -0.5], ['torchiere-lamp', 4, 0, 'n', 1], ['shelf-unit', 2, 0, 's'], ['shelf-unit', 4, 0, 's'], ['carpet', 3, 0, 'c'],
  // Комора
  ['shelf-unit', 0, 0, 'n'], ['shelf-unit', 1, 0, 'n'], ['medicine-cabinet', 0, 0, 'w'], ['shelf-unit', 1, 0, 's'],
  // Котельня
  ['upright-cabinet', 5, 0, 'n', 0.5], ['upright-cabinet', 6, 0, 'n', -0.5], ['vending-machine', 6, 0, 'e', -0.6], ['shelf-unit', 5, 0, 's'],
  // Винний льох
  ['back-shelf', 2, 1, 'n'], ['back-shelf', 4, 1, 'n'], ['shelf-unit', 2, 2, 'w'], ['shelf-unit', 4, 2, 'e'], ['back-shelf', 2, 2, 's'], ['back-shelf', 4, 2, 's'],
  ['bistro-table', 3, 1, 'c', -0.9, 0.2], ['bistro-chair', 3, 1, 'c', -0.9, 0.75, 0], ['bistro-table', 3, 2, 'c', 0.9, -0.2], ['bistro-chair', 3, 2, 'c', 0.9, -0.75, 2],
  // Сховище
  ['shelf-unit', 0, 1, 'w', -0.5], ['shelf-unit', 0, 2, 'w', 0.5], ['upright-cabinet', 1, 1, 'n', -0.7], ['shelf-unit', 1, 2, 'e'], ['medicine-cabinet', 1, 2, 's'],
  // Стара шахта
  ['shelf-unit', 6, 1, 'e'], ['shelf-unit', 6, 2, 'e'], ['upright-cabinet', 5, 1, 'n', 0.5], ['torchiere-lamp', 5, 2, 'w', -1], ['floor-planter', 5, 2, 's', -1],
  // Склад
  ['shelf-unit', 0, 3, 'w'], ['shelf-unit', 0, 4, 'w'], ['back-shelf', 0, 4, 's'], ['back-shelf', 1, 4, 's'], ['upright-cabinet', 1, 3, 'n', -0.7], ['fridge-cooler', 1, 4, 'e'],
  // Дегустаційна зала
  ['back-shelf', 2, 4, 's'], ['back-shelf', 4, 4, 's'], ['shelf-unit', 2, 3, 'n'], ['shelf-unit', 4, 3, 'n'],
  ['bistro-table', 3, 3, 'c', -1, 0.3], ['bistro-chair', 3, 3, 'c', -1, 0.85, 0], ['bistro-table', 3, 3, 'c', 1, 0.3], ['bistro-chair', 3, 3, 'c', 1, 0.85, 0], ['bistro-table', 3, 4, 'c', 0, -0.1],
  // Кімната відпочинку
  ['lobby-sofa', 6, 3, 'e'], ['lobby-sofa', 6, 4, 'e'], ['lobby-table', 6, 3, 'e', 0.9, 1], ['hifi-stack', 5, 4, 's', 0.6], ['armchair', 6, 4, 's', -0.6], ['shelf-unit', 5, 3, 'n'], ['torchiere-lamp', 5, 4, 'w', 0.9],
]);

export const DEFAULT_LAYOUTS: Record<FloorId, FloorLayout> = { upper: UPPER, basement: BASEMENT };
