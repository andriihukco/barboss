import { line, type Msg, type PartyRules } from './party';

/**
 * «Зіпсований телефон»: everyone writes a phrase, the next player draws it, the next one writes what the drawing shows, and so on.
 * At the end every chain is shown from the first phrase to the last picture.
 *
 * A drawing is a list of strokes; a stroke is [colour, width, x0, y0, x1, y1, …] with points from 0 to 255.
 */
export const WRITE = 40, DRAW = 80, SHOW = 4, MOST_STEPS = 8, GRACE = 3;
export const COLORS = ['#20160f', '#f4ead8', '#b3123d', '#e0a52f', '#3f9a6c', '#2f5f86', '#8a6fc0', '#a0673a'] as const;
export const WIDTHS = [2, 5, 10, 18] as const;
export const MAX_POINTS = 6000, MAX_STROKES = 300;

export type Stroke = number[];
export interface Entry { by: number; text?: string; draw?: Stroke[] }
export interface Phone {
  players: number; gone: boolean[]; steps: number; step: number; phase: 'play' | 'show' | 'over'; until: number;
  /** Chain c starts with player c's phrase; entry k of it is made by player (c + k) % players. */ chains: Entry[][];
  /** How much of the film is shown: chain and entry. */ at: [number, number]; n: number;
}

/** Keeps only what can be a drawing, or says it is not one. */
export function clean(v: unknown): Stroke[] | null {
  if (!Array.isArray(v) || v.length > MAX_STROKES) return null;
  let points = 0;
  const out: Stroke[] = [];
  for (const s of v) {
    if (!Array.isArray(s) || s.length < 4 || s.length % 2 || !s.every((x) => Number.isInteger(x) && x >= 0 && x <= 255)) return null;
    if (s[0] >= COLORS.length || s[1] >= WIDTHS.length) return null;
    points += (s.length - 2) / 2;
    if (points > MAX_POINTS) return null;
    out.push(s as Stroke);
  }
  return out;
}
/** How many points a drawing has. */
export const pointsOf = (d: readonly Stroke[]) => d.reduce((n, s) => n + (s.length - 2) / 2, 0);
/** The drawing as it was after its first `n` points: the replay of a drawing grows it point by point, in the order it was drawn. */
export function partial(d: readonly Stroke[], n: number): Stroke[] {
  const out: Stroke[] = [];
  for (const s of d) {
    if (n <= 0) break;
    const k = Math.min((s.length - 2) / 2, n);
    out.push(s.slice(0, 2 + k * 2)); n -= k;
  }
  return out;
}
/** Milliseconds a replay takes: long enough to watch even a few lines, fast for big drawings, never longer than `most`. */
export const replayTime = (d: readonly Stroke[], most = 2800) => (pointsOf(d) ? Math.max(1200, Math.min(most, pointsOf(d) * 18 + d.length * 60)) : 0);
export const kindOf = (step: number) => (step % 2 ? 'draw' : 'write');
/** Which chain player `p` works on at `step`. */
export const chainOf = (s: Phone, p: number, step = s.step) => (p - step + s.players * 8) % s.players;
const due = (step: number) => (kindOf(step) === 'draw' ? DRAW : WRITE);

function nextStep(s: Phone, now: number): void {
  // Whoever did not finish in time passes on an empty page.
  for (let c = 0; c < s.players; c++) if (!s.chains[c][s.step]) s.chains[c][s.step] = { by: (c + s.step) % s.players, ...(kindOf(s.step) === 'draw' ? { draw: [] } : { text: '' }) };
  s.step++; s.n++;
  if (s.step >= s.steps) { s.phase = 'show'; s.at = [0, 0]; s.until = now + SHOW * 1000; return; }
  s.until = now + due(s.step) * 1000;
}
function forward(s: Phone, now: number): void {
  const [c, e] = s.at;
  if (e + 1 < s.chains[c].length) s.at = [c, e + 1]; else if (c + 1 < s.players) s.at = [c + 1, 0]; else { s.phase = 'over'; s.n++; return; }
  s.until = now + SHOW * 1000; s.n++;
}

export const phone: PartyRules<Phone> = {
  start(players, { now }) {
    return { players, gone: Array(players).fill(false), steps: players === 2 ? 3 : Math.min(players, MOST_STEPS), step: 0, phase: 'play', until: now + WRITE * 1000, chains: Array.from({ length: players }, () => []), at: [0, 0], n: 0 };
  },
  act(s, p, m, now) {
    if (s.gone[p]) return false;
    // The first player at the table may move the film on sooner.
    if (m.do === 'next') { if (s.phase !== 'show' || p !== s.gone.indexOf(false)) return false; forward(s, now); return true; }
    if (s.phase !== 'play' || m.do !== 'give') return false;
    const c = chainOf(s, p), at = s.chains[c];
    if (at[s.step]) return false;
    if (kindOf(s.step) === 'draw') { const d = clean(m.draw); if (!d) return false; at[s.step] = { by: p, draw: d }; }
    else at[s.step] = { by: p, text: line(m.text, 80) };
    s.n++;
    if (s.chains.every((ch, k) => ch[s.step] || s.gone[(k + s.step) % s.players])) nextStep(s, now);
    return true;
  },
  tick(s, now) {
    if (s.phase === 'over' || now < s.until) return false;
    if (s.phase === 'show') { forward(s, now); return true; }
    // A few seconds' grace for drawings still on their way.
    if (now < s.until + GRACE * 1000) return false;
    nextStep(s, now);
    return true;
  },
  leave(s, p, now) {
    if (s.gone[p]) return;
    s.gone[p] = true; s.n++;
    if (s.gone.filter((g) => !g).length < 2) { s.phase = 'over'; return; }
    if (s.phase === 'play' && s.chains.every((ch, k) => ch[s.step] || s.gone[(k + s.step) % s.players])) nextStep(s, now);
  },
  view(s, p, now) {
    const left = Math.max(0, Math.ceil((s.until - now) / 1000)), base = { phase: s.phase, step: s.step, steps: s.steps, left, gone: s.gone, n: s.n };
    if (s.phase === 'play') {
      const c = chainOf(s, p), ready = s.chains.filter((ch) => ch[s.step]).length;
      return { ...base, kind: kindOf(s.step), before: s.step ? s.chains[c][s.step - 1] : null, sent: !!s.chains[c][s.step], ready, of: s.players } satisfies Msg;
    }
    // Only the chain being shown, up to the entry being shown: drawings are big.
    const [c, e] = s.phase === 'over' ? [s.players - 1, s.steps - 1] : s.at;
    return { ...base, chain: c, chains: s.players, film: s.chains[c]?.slice(0, e + 1) ?? [] } satisfies Msg;
  },
  result(s) { return s.phase === 'over' ? { winners: [], fair: true } : null; },
};
