/** Billiard balls drawn as real spheres: every point of the picture is lit on its own, and the number rolls with the ball. */
const COLORS = ['#f6f1e4', '#f2b70f', '#1d4fb4', '#d3222f', '#5a2a8c', '#f0701c', '#14804a', '#8c1f2b', '#17181c'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const SPOT = 48, digits = new Map<number, Uint8ClampedArray>();
function spot(n: number): Uint8ClampedArray {
  let d = digits.get(n);
  if (!d) {
    const el = document.createElement('canvas'); el.width = el.height = SPOT; const c = el.getContext('2d')!;
    c.fillStyle = '#f6f1e4'; c.fillRect(0, 0, SPOT, SPOT); c.fillStyle = '#17181c'; c.font = `800 ${n > 9 ? 27 : 33}px "IBM Plex Sans", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), SPOT / 2, SPOT / 2 + 2);
    digits.set(n, (d = c.getImageData(0, 0, SPOT, SPOT).data));
  }
  return d;
}
/** The way a ball is turned: three rows of a matrix. */
export type Turn = number[];
export const still = (n: number): Turn => roll([1, 0, 0, 0, 1, 0, 0, 0, 1], Math.cos(n * 1.7) * 0.45, Math.sin(n * 1.7) * 0.45);
/** Rolls by (dx, dy), measured in radii of the ball. */
export function roll(m: Turn, dx: number, dy: number): Turn {
  const a = Math.hypot(dx, dy);
  if (a < 1e-5) return m;
  // The axis lies on the table, across the way the ball goes.
  const ux = -dy / a, uy = dx / a, c = Math.cos(a), s = Math.sin(a), t = 1 - c, r = [t * ux * ux + c, t * ux * uy, s * uy, t * ux * uy, t * uy * uy + c, -s * ux, -s * uy, s * ux, c], o: Turn = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(r[i * 3] * m[j] + r[i * 3 + 1] * m[3 + j] + r[i * 3 + 2] * m[6 + j]);
  return o;
}
/** Paints ball `n` on its own small picture, `size` points wide. (lx, ly) is where the lamp is. */
export function paintBall(el: HTMLCanvasElement, size: number, n: number, m: Turn, lx: number, ly: number): void {
  if (el.width !== size) el.width = el.height = size;
  const c = el.getContext('2d')!, img = c.createImageData(size, size), d = img.data, R = size / 2 - 0.5, color = COLORS[n > 8 ? n - 8 : n], white = COLORS[0], text = n ? spot(n) : null;
  for (let py = 0, i = 0; py < size; py++) for (let px = 0; px < size; px++, i += 4) {
    const x = (px + 0.5 - size / 2) / R, y = (py + 0.5 - size / 2) / R, q = x * x + y * y;
    if (q > 1.08) continue;
    const z = Math.sqrt(Math.max(0, 1 - q)), a = m[0] * x + m[3] * y + m[6] * z, b = m[1] * x + m[4] * y + m[7] * z, e = m[2] * x + m[5] * y + m[8] * z;
    let [r, g, bl] = n > 8 && Math.abs(b) > 0.56 ? white : color;
    if (text && a * a + b * b < 0.2) { const k = ((Math.round(((b / 0.45) * 0.5 + 0.5) * (SPOT - 1)) * SPOT + Math.round((((e > 0 ? a : -a) / 0.45) * 0.5 + 0.5) * (SPOT - 1))) * 4); r = text[k]; g = text[k + 1]; bl = text[k + 2]; }
    else if (!n && (a * a + b * b < 0.02 || a * a + e * e < 0.02 || b * b + e * e < 0.02)) [r, g, bl] = [200, 34, 50];
    const lit = 0.42 + 0.68 * Math.max(0, x * lx + y * ly + z * 0.82), h = Math.max(0, x * lx * 0.62 + y * ly * 0.62 + z * 0.93), gloss = h ** 60 * 235;
    d[i] = r * lit + gloss; d[i + 1] = g * lit + gloss; d[i + 2] = bl * lit + gloss; d[i + 3] = 255 * Math.max(0, Math.min(1, (1 - Math.sqrt(q)) * R + 0.5));
  }
  c.putImageData(img, 0, 0);
}
