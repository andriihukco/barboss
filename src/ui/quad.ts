/** A CSS `matrix3d` that lays a box of `w` by `h` pixels (top left at its origin) onto the four corners `p`: top left, top right, bottom right, bottom left. */
export function quad(p: readonly (readonly [number, number])[], w: number, h: number): string {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p as [[number, number], [number, number], [number, number], [number, number]];
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  // A flat quad (no depth in it) is just a plane of the page.
  const g = det === 0 ? 0 : (dx3 * dy2 - dx2 * dy3) / det, k = det === 0 ? 0 : (dx1 * dy3 - dx3 * dy1) / det;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return `matrix3d(${[a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].join(',')})`;
}

/** Where a point of the box lands under that matrix: for checking the corners. */
export function apply(m: string, x: number, y: number): [number, number] {
  const v = m.slice(9, -1).split(',').map(Number) as number[], w = v[3]! * x + v[7]! * y + 1;
  return [(v[0]! * x + v[4]! * y + v[12]!) / w, (v[1]! * x + v[5]! * y + v[13]!) / w];
}
