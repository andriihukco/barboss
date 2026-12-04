/** Cigarettes hurt the lungs, cocktails the liver. Overall health is what is left of both. */
export type Organ = 'lungs' | 'liver';
export type Body = Record<Organ, number>;
const KEY = 'barboss-body', FULL: Body = { lungs: 100, liver: 100 }, clamp = (n: number) => Math.min(100, Math.max(0, n));
/** Points per second; a wrecked organ needs about an hour to recover on its own. */
const REST = 0.028;

/** The weaker organ counts twice. */
export const overall = (b: Body) => Math.round((b.lungs + b.liver + Math.min(b.lungs, b.liver)) / 3);
export const change = (b: Body, d: Partial<Body>): Body => ({ lungs: clamp(b.lungs + (d.lungs ?? 0)), liver: clamp(b.liver + (d.liver ?? 0)) });
export const rest = (b: Body, seconds: number): Body => change(b, { lungs: REST * seconds, liver: REST * seconds });
/** Medicine helps the weaker organ first. */
export function heal(b: Body, points: number): Body {
  const weak: Organ = b.lungs <= b.liver ? 'lungs' : 'liver', other: Organ = weak === 'lungs' ? 'liver' : 'lungs', first = Math.min(points * 2, 100 - b[weak]);
  return change(b, { [weak]: first, [other]: points * 2 - first });
}
export function readBody(): Body {
  try { const b = JSON.parse(localStorage.getItem(KEY) ?? '') as Body; if (Number.isFinite(b.lungs) && Number.isFinite(b.liver)) return change(b, {}); } catch { /* first visit */ }
  return { ...FULL };
}
export const saveBody = (b: Body) => { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* private mode */ } };
