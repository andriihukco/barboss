import { line, shuffle, type Msg, type PartyRules } from './party';

/**
 * «Поясни слово»: two teams take turns. One player explains a word in writing (or out loud, if the hall hears them);
 * the rest of their team types guesses. The server checks every guess and every hint.
 */
export const TURN = 60, READY = 5, TARGET = 10, MOST_TURNS = 12;
/** Lower case, one kind of apostrophe, a Latin i read as the Ukrainian one, letters only. */
export const norm = (s: string) => s.toLowerCase().replace(/[’'ʼ`]/g, '\'').replace(/i/g, 'і').replace(/[^a-zа-яіїєґ']/g, '');
/** A hint may not contain the start of the word. */
export const stem = (w: string) => { const n = norm(w); return n.slice(0, Math.max(3, Math.ceil(n.length * 0.6))); };
function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
/** Right, or one letter off in a long word. */
export const guessed = (guess: string, word: string) => { const g = norm(guess), w = norm(word); return g === w || (w.length >= 6 && near(g, w)); };

export interface Words {
  teams: number[]; gone: boolean[]; score: [number, number]; team: 0 | 1; turns: number; /** Who explains next in each team, as an index into its players. */ next: [number, number];
  explainer: number; phase: 'ready' | 'turn' | 'over'; until: number;
  deck: string[]; word: string; /** This turn's words: guessed, skipped, or the one left when time ran out. */ done: { word: string; ok: boolean | null }[];
  talk: { by: number; text: string; kind: 'hint' | 'guess' | 'ok' }[]; n: number;
}

const team = (s: Words, t: number) => s.teams.map((x, p) => (x === t && !s.gone[p] ? p : -1)).filter((p) => p >= 0);
function nextWord(s: Words): void { s.word = s.deck.pop() ?? ''; if (!s.word) s.phase = 'over'; }
function ready(s: Words, now: number): void {
  const list = team(s, s.team);
  if (list.length < 2 || team(s, 1 - s.team).length < 1) { s.phase = 'over'; s.n++; return; }
  s.explainer = list[s.next[s.team] % list.length]; s.next[s.team]++;
  s.phase = 'ready'; s.until = now + READY * 1000; s.done = []; s.talk = []; s.word = ''; s.n++;
}
function finish(s: Words, now: number): void {
  if (s.word) s.done.push({ word: s.word, ok: null });
  s.turns++; s.n++;
  // Both teams have had the same number of turns: someone at the target, or the last turn, ends it.
  if (s.turns % 2 === 0 && (Math.max(...s.score) >= TARGET || s.turns >= MOST_TURNS)) { s.phase = 'over'; s.word = ''; return; }
  s.team = (1 - s.team) as 0 | 1;
  const done = s.done;
  ready(s, now);
  s.done = done; // the last turn's words stay on screen during the countdown
}

/** `deck` is the word list; the server gives the real one, tests a short one. */
export const words = (deck: readonly string[]): PartyRules<Words> => ({
  start(players, { teams, rand, now }) {
    const s: Words = { teams: teams.slice(0, players), gone: Array(players).fill(false), score: [0, 0], team: rand() < 0.5 ? 0 : 1, turns: 0, next: [0, 0], explainer: 0, phase: 'ready', until: 0, deck: shuffle([...deck], rand), word: '', done: [], talk: [], n: 0 };
    ready(s, now);
    return s;
  },
  act(s, p, m) {
    if (s.phase !== 'turn' || s.gone[p]) return false;
    const text = line(m.text, 60);
    if (p === s.explainer) {
      if (m.do === 'skip') { s.done.push({ word: s.word, ok: false }); s.score[s.team] = Math.max(0, s.score[s.team] - 1); nextWord(s); s.n++; return true; }
      if (m.do !== 'say' || !text) return false;
      // Saying the word, or its start, does not count: the hint is not shown.
      if (norm(text).includes(stem(s.word))) return false;
      s.talk.push({ by: p, text, kind: 'hint' }); s.talk = s.talk.slice(-30); s.n++;
      return true;
    }
    if (m.do !== 'say' || !text || s.teams[p] !== s.team) return false;
    const ok = guessed(text, s.word);
    s.talk.push({ by: p, text, kind: ok ? 'ok' : 'guess' }); s.talk = s.talk.slice(-30); s.n++;
    if (ok) { s.done.push({ word: s.word, ok: true }); s.score[s.team]++; nextWord(s); }
    return true;
  },
  tick(s, now) {
    if (s.phase === 'over' || now < s.until) return false;
    if (s.phase === 'ready') { s.phase = 'turn'; s.until = now + TURN * 1000; s.done = []; nextWord(s); s.n++; return true; }
    finish(s, now);
    return true;
  },
  leave(s, p, now) {
    if (s.gone[p] || s.phase === 'over') return;
    s.gone[p] = true; s.n++;
    if (team(s, 0).length < 1 || team(s, 1).length < 1) { s.phase = 'over'; s.word = ''; return; }
    // An explainer who leaves before the turn has begun is replaced by the next one of the same team: the team keeps its turn.
    if (p === s.explainer && s.phase === 'ready') { const done = s.done; ready(s, now); s.done = done; }
    else if (p === s.explainer) { s.word = ''; finish(s, now); }
    else if (team(s, s.team).length < 2) finish(s, now);
  },
  view(s, p, now) {
    const show = s.phase !== 'turn' || p === s.explainer;
    return { teams: s.teams, gone: s.gone, score: s.score, team: s.team, explainer: s.explainer, phase: s.phase, turns: s.turns, target: TARGET, most: MOST_TURNS,
      left: Math.max(0, Math.ceil((s.until - now) / 1000)), word: show ? s.word : '', letters: s.word.length, done: s.done, talk: s.talk, n: s.n } satisfies Msg;
  },
  result(s) {
    if (s.phase !== 'over') return null;
    const fair = team(s, 0).length > 0 && team(s, 1).length > 0, win = s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1;
    return { winners: win < 0 || !fair ? [] : team(s, win), fair };
  },
});
