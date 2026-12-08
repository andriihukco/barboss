/** The three games for two teams: code words, the quiz and cities. */
import { line } from '../party';
import { norm, stem } from '../words';
import { CITIES, QUIZ, type Topic } from './content';
import { base, end, frame, rules, say, seats, secs, shuffle, type Base, type Cell, type Screen } from './screen';

/** The same names as at the table (`TEAM` on the screen). */
export const TEAMS = ['Червоні', 'Сині'];
const of = (s: Base & { teams: number[] }, t: number) => seats(s).filter((p) => s.teams[p] === t);
const winTeam = (s: Base & { teams: number[] }, t: number) => end(s, of(s, t));
/** A team with fewer than `n` players cannot go on. */
const short = (s: Base & { teams: number[] }, n: number) => { if (of(s, 0).length >= n && of(s, 1).length >= n) return false; end(s, [], false); return true; };

/* ---------- Code words ---------- */
type Owner = 0 | 1 | 'plain' | 'trap';
export interface Codes extends Base { teams: number[]; team: 0 | 1; words: string[]; owner: Owner[]; open: boolean[]; captain: [number, number]; clue: { word: string; n: number } | null; tries: number; /** Why the captain's last clue was not taken; only they see it. */ bad: string }
const leftFor = (s: Codes, t: number) => s.owner.filter((o, i) => o === t && !s.open[i]).length;
function pass(s: Codes, now: number): void { s.bad = ''; s.team = (1 - s.team) as 0 | 1; s.clue = null; s.tries = 0; secs(s, 'clock', now); }
export const codes = (deck: readonly string[]) => rules<Codes>({
  min: 4,
  start(players, o) {
    const b = base(players, o, { clock: '90', traps: '1' }), team: 0 | 1 = o.rand() < 0.5 ? 0 : 1, traps = Number(b.opts.traps);
    const owner = shuffle<Owner>([...Array<Owner>(9).fill(team), ...Array<Owner>(8).fill((1 - team) as 0 | 1), ...Array<Owner>(traps).fill('trap'), ...Array<Owner>(8 - traps).fill('plain')], o.rand);
    const s: Codes = { ...b, teams: o.teams.slice(0, players), team, words: shuffle([...deck], o.rand).slice(0, 25), owner, open: Array(25).fill(false), captain: [0, 0], clue: null, tries: 0, bad: '' };
    s.captain = [of(s, 0)[0], of(s, 1)[0]];
    secs(s, 'clock', o.now);
    return s;
  },
  act(s, p, m, now) {
    if (s.teams[p] !== s.team) return false;
    const captain = p === s.captain[s.team];
    if (m.do === 'clue') {
      const [raw, count] = line(m.text, 30).split(' '), n = Number(count);
      if (!captain || s.clue) return false;
      if (!raw || !Number.isInteger(n) || n < 1 || n > 9) { s.bad = 'Напишіть слово і число від 1 до 9'; return true; }
      // A clue may not be one of the words on the table, or a piece of one.
      if (s.words.some((w, i) => !s.open[i] && (norm(raw).includes(stem(w)) || norm(w).includes(stem(raw))))) { s.bad = 'Це слово зі столу, скажіть інакше'; return true; }
      s.bad = ''; s.clue = { word: raw, n }; s.tries = n + 1; say(s, p, `Підказка: ${raw}, ${n}`); secs(s, 'clock', now);
      return true;
    }
    if (captain || !s.clue) return false;
    if (m.do === 'stop') { pass(s, now); return true; }
    const i = Number(m.id);
    if (m.do !== 'pick' || !Number.isInteger(i) || i < 0 || i > 24 || s.open[i]) return false;
    s.open[i] = true;
    const o = s.owner[i];
    say(s, p, `${s.words[i]}: ${o === 'trap' ? 'пастка' : o === 'plain' ? 'нічиє' : TEAMS[o]}`);
    if (o === 'trap') winTeam(s, 1 - s.team);
    else if (leftFor(s, 0) === 0) winTeam(s, 0);
    else if (leftFor(s, 1) === 0) winTeam(s, 1);
    else if (o !== s.team || --s.tries < 1) pass(s, now);
    return true;
  },
  late: pass,
  left(s, p) {
    if (short(s, 2)) return;
    const t = s.teams[p];
    if (s.captain[t] === p) s.captain[t as 0 | 1] = of(s, t)[0];
  },
  view(s, p, now): Screen {
    const knows = s.over || s.captain.includes(p), mine = s.teams[p] === s.team, cap = p === s.captain[s.team];
    const cells: Cell[] = s.words.map((w, i) => {
      const o = s.owner[i], shown = s.open[i] || knows;
      return { id: String(i), text: w, open: s.open[i], tone: !shown ? undefined : o === 0 ? 'a' : o === 1 ? 'b' : o, mark: !shown ? undefined : o === 'trap' ? 'пастка' : o === 'plain' ? 'нічиє' : TEAMS[o], can: !s.over && mine && !cap && !!s.clue && !s.open[i] };
    });
    const turn = s.captain[s.team];
    return {
      ...frame(s, now), title: `Лишилося: ${TEAMS[0]} ${leftFor(s, 0)}, ${TEAMS[1]} ${leftFor(s, 1)}`, turn: s.clue ? null : turn, teams: s.teams,
      say: s.over ? '' : s.clue ? `${TEAMS[s.team]} відгадують: «${s.clue.word}», ${s.clue.n}` : cap ? s.bad || 'Дайте підказку: слово і число' : `Капітан {${turn}} думає над підказкою`,
      grid: { cols: 5, cells },
      input: !s.over && cap && !s.clue ? { do: 'clue', label: 'Підказка, наприклад: море 2', button: 'Сказати', max: 30 } : undefined,
      actions: !s.over && mine && !cap && s.clue ? [{ do: 'stop', label: 'Досить, передати хід' }] : undefined,
      outro: s.over ? `Капітани: {${s.captain[0]}} і {${s.captain[1]}}` : undefined,
    };
  },
});

/* ---------- Quiz ---------- */
export interface Quiz extends Base { teams: number[]; deck: { q: string; answers: string[]; right: number }[]; at: number; picked: (number | null)[]; phase: 'ask' | 'show'; score: [number, number] }
const SHOW = 4000;
function reveal(s: Quiz, now: number): void {
  const q = s.deck[s.at];
  // Each team earns the share of its players who got it right, in points of ten, so a bigger team is not stronger.
  for (const t of [0, 1] as const) { const list = of(s, t); s.score[t] += Math.round((10 * list.filter((p) => s.picked[p] === q.right).length) / list.length); }
  s.phase = 'show'; s.until = now + SHOW;
}
export const quiz = rules<Quiz>({
  min: 4,
  start(players, o) {
    const b = base(players, o, { count: '10', clock: '20', topic: 'all' });
    const pool = QUIZ.filter((q) => b.opts.topic === 'all' || q[0] === (b.opts.topic as Topic));
    const deck = shuffle([...pool], o.rand).slice(0, Number(b.opts.count)).map(([, q, ...answers]) => {
      const mixed = shuffle([...answers], o.rand);
      return { q, answers: mixed, right: mixed.indexOf(answers[0]) };
    });
    const s: Quiz = { ...b, teams: o.teams.slice(0, players), deck, at: 0, picked: Array(players).fill(null), phase: 'ask', score: [0, 0] };
    secs(s, 'clock', o.now);
    return s;
  },
  act(s, p, m, now) {
    const i = Number(m.id);
    if (m.do !== 'choose' || s.phase !== 'ask' || s.picked[p] !== null || !Number.isInteger(i) || i < 0 || i > 3) return false;
    s.picked[p] = i;
    if (seats(s).every((x) => s.picked[x] !== null)) reveal(s, now);
    return true;
  },
  late(s, now) {
    if (s.phase === 'ask') return reveal(s, now);
    if (s.at + 1 >= s.deck.length) return end(s, s.score[0] === s.score[1] ? [] : of(s, s.score[0] > s.score[1] ? 0 : 1));
    s.at++; s.picked.fill(null); s.phase = 'ask'; secs(s, 'clock', now);
  },
  left(s, _p, now) { if (!short(s, 1) && s.phase === 'ask' && seats(s).every((x) => s.picked[x] !== null)) reveal(s, now); },
  view(s, p, now): Screen {
    const q = s.deck[s.at], shown = s.phase === 'show' || s.over;
    return {
      ...frame(s, now), title: `Запитання ${s.at + 1} з ${s.deck.length}`, turn: null, teams: s.teams, teamScore: s.score,
      say: s.over ? '' : shown ? (s.picked[p] === q.right ? 'Правильно' : s.picked[p] === null ? 'Час вийшов' : 'Неправильно') : s.picked[p] === null ? 'Оберіть відповідь' : 'Чекаємо на інших',
      card: { label: TEAMS[s.teams[p]], big: q.q },
      choices: q.answers.map((a, i) => ({ id: String(i), label: a, on: s.picked[p] === i, can: !shown && s.picked[p] === null, note: shown && i === q.right ? 'правильна' : undefined })),
    };
  },
});

/* ---------- Cities ---------- */
export interface Cities extends Base { teams: number[]; team: 0 | 1; lives: [number, number]; used: string[]; letter: string; list: Map<string, string> }
/** The letter the next city starts with: the last one of this name that still has cities. */
function nextLetter(s: Cities, name: string): string {
  const free = [...s.list.keys()].filter((c) => !s.used.includes(c));
  return [...norm(name)].reverse().find((ch) => free.some((c) => c.startsWith(ch))) ?? '';
}
function miss(s: Cities, now: number): void {
  s.lives[s.team]--;
  say(s, null, `${TEAMS[s.team]} не встигли`);
  if (s.lives[s.team] <= 0) return winTeam(s, 1 - s.team);
  s.team = (1 - s.team) as 0 | 1; secs(s, 'clock', now);
}
export const cities = rules<Cities>({
  min: 4,
  start(players, o) {
    const b = base(players, o, { clock: '30', where: 'world', lives: '3' });
    const names = b.opts.where === 'ua' ? CITIES.ua : [...CITIES.ua, ...CITIES.world];
    const n = Number(b.opts.lives);
    const s: Cities = { ...b, teams: o.teams.slice(0, players), team: o.rand() < 0.5 ? 0 : 1, lives: [n, n], used: [], letter: '', list: new Map(names.map((c) => [norm(c), c])) };
    secs(s, 'clock', o.now);
    return s;
  },
  act(s, p, m, now) {
    if (m.do !== 'say' || s.teams[p] !== s.team) return false;
    const key = norm(line(m.text, 40)), name = s.list.get(key);
    // A name that does not fit is written down with the reason, so nobody wonders why nothing happened.
    const why = !name ? 'немає в довіднику' : s.used.includes(key) ? 'вже було' : s.letter && !key.startsWith(s.letter) ? `потрібна літера «${s.letter.toUpperCase()}»` : '';
    if (why) { say(s, p, `${line(m.text, 40)}: ${why}`); return true; }
    s.used.push(key); say(s, p, name!);
    s.letter = nextLetter(s, name!);
    s.team = (1 - s.team) as 0 | 1; secs(s, 'clock', now);
    return true;
  },
  late: miss,
  left(s) { short(s, 1); },
  view(s, p, now): Screen {
    const mine = s.teams[p] === s.team, last = s.used.length ? s.list.get(s.used[s.used.length - 1])! : '';
    return {
      ...frame(s, now), title: `Життя: ${TEAMS[0]} ${s.lives[0]}, ${TEAMS[1]} ${s.lives[1]}`, turn: null, teams: s.teams,
      say: s.over ? '' : mine ? 'Назвіть місто' : `Називають ${TEAMS[s.team]}`,
      card: { label: last ? `Було: ${last}` : 'Перше місто', big: s.letter ? s.letter.toUpperCase() : 'Будь-яке', note: s.letter ? 'на цю літеру' : undefined },
      input: !s.over && mine ? { do: 'say', label: 'Місто', button: 'Назвати', max: 40 } : undefined,
    };
  },
});
