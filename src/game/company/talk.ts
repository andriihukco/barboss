/** Four games of talking and guessing, everyone for themselves: spy, hangman, who am I and funny answers. */
import { line } from '../party';
import { guessed, norm } from '../words';
import { PEOPLE, PLACES, PROMPTS, type Cast } from './content';
import { after, base, best, end, frame, rules, say, seats, secs, shuffle, type Base, type Screen } from './screen';

/* ---------- Spy ---------- */
export interface Spy extends Base { spy: number; place: string; places: string[]; phase: 'talk' | 'vote'; votes: (number | null)[]; told: string }
function count(s: Spy): void {
  const n = Array(s.players).fill(0);
  for (const p of seats(s)) if (s.votes[p] !== null) n[s.votes[p]!]++;
  const top = Math.max(...n), accused = n.indexOf(top);
  // The spy is caught only when more people name them than anybody else.
  const caught = top > 0 && n.filter((v) => v === top).length === 1 && accused === s.spy;
  s.told = caught ? 'Шпигуна викрито' : 'Шпигун не викритий';
  end(s, caught ? seats(s).filter((p) => p !== s.spy) : [s.spy]);
}
function vote(s: Spy, now: number): void { s.phase = 'vote'; s.until = now + 45_000; }
export const spy = rules<Spy>({
  min: 3,
  start(players, o) {
    const b = base(players, o, { clock: '300', places: '16' });
    const places = shuffle([...PLACES], o.rand).slice(0, Number(b.opts.places));
    const s: Spy = { ...b, spy: Math.floor(o.rand() * players), place: places[Math.floor(o.rand() * places.length)], places: [...places].sort((a, c) => a.localeCompare(c, 'uk')), phase: 'talk', votes: Array(players).fill(null), told: '' };
    secs(s, 'clock', o.now);
    return s;
  },
  act(s, p, m, now) {
    const text = line(m.text, 100);
    if (m.do === 'say' && text) { say(s, p, text); return true; }
    if (m.do === 'accuse' && s.phase === 'talk') { say(s, p, 'Час голосувати'); vote(s, now); return true; }
    // The spy may stop the game at any moment by naming the place: right wins, wrong loses.
    if (m.do === 'pick' && p === s.spy) {
      const guess = s.places[Number(m.id)];
      if (!guess) return false;
      const ok = guess === s.place;
      s.told = ok ? 'Шпигун назвав місце' : `Шпигун помилився: ${guess}`;
      end(s, ok ? [s.spy] : seats(s).filter((x) => x !== s.spy));
      return true;
    }
    const at = Number(m.id);
    if (m.do !== 'choose' || s.phase !== 'vote' || !seats(s).includes(at) || at === p) return false;
    s.votes[p] = at;
    if (seats(s).every((x) => s.votes[x] !== null)) count(s);
    return true;
  },
  late(s, now) { if (s.phase === 'talk') vote(s, now); else count(s); },
  left(s, p) {
    if (p === s.spy) { s.told = 'Шпигун вийшов'; return end(s, [], false); }
    for (let k = 0; k < s.players; k++) if (s.votes[k] === p) s.votes[k] = null;
  },
  view(s, p, now): Screen {
    const me = p === s.spy;
    return {
      ...frame(s, now), title: s.phase === 'talk' ? 'Розпитуйте одне одного' : 'Голосування', turn: null,
      say: s.over ? '' : s.phase === 'vote' ? (s.votes[p] === null ? 'Хто шпигун?' : 'Чекаємо на інших') : me ? 'Не видайте себе. Здогадалися, де ви, натисніть місце' : 'Знайдіть того, хто не знає місця',
      card: s.over ? { label: 'Місце', big: s.place } : me ? { label: 'Ваша роль', big: 'Шпигун', note: 'Місце вам невідоме' } : { label: 'Ви в місці', big: s.place },
      grid: me && !s.over ? { cols: 2, cells: s.places.map((x, i) => ({ id: String(i), text: x, can: true })) } : undefined,
      choices: s.phase === 'vote' && !s.over ? seats(s).filter((x) => x !== p).map((x) => ({ id: String(x), seat: x, on: s.votes[p] === x, can: true })) : undefined,
      input: s.over ? undefined : { do: 'say', label: 'Запитання або відповідь', button: 'Сказати', max: 100 },
      actions: !s.over && s.phase === 'talk' ? [{ do: 'accuse', label: 'Почати голосування' }] : undefined,
      outro: s.over ? `${s.told}. Шпигуном був {${s.spy}}. Місце: ${s.place}` : undefined,
    };
  },
});

/* ---------- Hangman ---------- */
export const ABC = 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя';
export interface Hang extends Base { deck: string[]; word: string; tried: string[]; lives: number; turn: number; score: number[]; round: number; last: string }
const hidden = (s: Hang) => [...s.word].filter((c) => ABC.includes(c) && !s.tried.includes(c)).length;
function word(s: Hang, now: number): void {
  s.word = (s.deck.pop() ?? '').toLowerCase().replace(/['ʼ]/g, '’'); s.tried = []; s.lives = Number(s.opts.lives);
  secs(s, 'clock', now);
}
function done(s: Hang, now: number): void {
  s.last = s.word; s.round++;
  if (s.round >= Number(s.opts.words) || !s.deck.length) return end(s, best(s, s.score));
  s.turn = after(s, s.turn); word(s, now);
}
function wrong(s: Hang, now: number): void {
  if (--s.lives <= 0) return done(s, now);
  s.turn = after(s, s.turn); secs(s, 'clock', now);
}
export const hang = (deck: readonly string[]) => rules<Hang>({
  min: 2,
  start(players, o) {
    const b = base(players, o, { lives: '8', words: '3', clock: '30' });
    const s: Hang = { ...b, deck: shuffle(deck.filter((w) => norm(w).length >= 5), o.rand), word: '', tried: [], lives: 0, turn: Math.floor(o.rand() * players), score: Array(players).fill(0), round: 0, last: '' };
    word(s, o.now);
    return s;
  },
  act(s, p, m, now) {
    if (p !== s.turn) return false;
    if (m.do === 'say') {
      const text = line(m.text, 30);
      if (!text) return false;
      say(s, p, text);
      if (norm(text) === norm(s.word)) { s.score[p] += hidden(s) + 3; done(s, now); } else wrong(s, now);
      return true;
    }
    const c = ABC[Number(m.id)];
    if (m.do !== 'pick' || !c || s.tried.includes(c)) return false;
    const found = [...s.word].filter((x) => x === c).length;
    s.tried.push(c);
    if (!found) { wrong(s, now); return true; }
    s.score[p] += found;
    if (!hidden(s)) done(s, now); else secs(s, 'clock', now);
    return true;
  },
  late(s, now) { s.turn = after(s, s.turn); secs(s, 'clock', now); },
  left(s, p, now) { if (s.turn === p) { s.turn = after(s, p); secs(s, 'clock', now); } },
  view(s, p, now): Screen {
    const my = p === s.turn && !s.over;
    return {
      ...frame(s, now), title: `Слово ${Math.min(s.round + 1, Number(s.opts.words))} з ${s.opts.words}`, turn: s.turn, score: s.score,
      say: s.over ? '' : my ? 'Ваша літера' : `Хід: {${s.turn}}`,
      card: { label: `Спроб лишилося: ${s.lives}`, big: [...s.word].map((c) => (!ABC.includes(c) || s.tried.includes(c) || s.over ? c.toUpperCase() : '_')).join(' '), note: s.last && !s.over ? `Попереднє слово: ${s.last}` : undefined },
      grid: s.over ? undefined : { cols: 7, cells: [...ABC].map((c, i) => ({ id: String(i), text: c.toUpperCase(), open: s.tried.includes(c), mark: s.tried.includes(c) ? (s.word.includes(c) ? 'є' : 'ні') : undefined, can: my && !s.tried.includes(c) })) },
      input: my ? { do: 'say', label: 'Усе слово, якщо знаєте', button: 'Назвати', max: 30 } : undefined,
      outro: s.over ? `Останнє слово: ${s.last}` : undefined,
    };
  },
});

/* ---------- Who am I ---------- */
export interface Who extends Base { roles: string[]; turn: number; asked: string; answers: (boolean | null)[] }
function nextAsker(s: Who, now: number): void { s.turn = after(s, s.turn); s.asked = ''; s.answers.fill(null); secs(s, 'clock', now); }
export const who = rules<Who>({
  min: 2,
  start(players, o) {
    const b = base(players, o, { cast: 'all', clock: '90' });
    const pool = b.opts.cast === 'all' ? Object.values(PEOPLE).flat() : PEOPLE[b.opts.cast as Cast];
    const s: Who = { ...b, roles: shuffle([...pool], o.rand).slice(0, players), turn: Math.floor(o.rand() * players), asked: '', answers: Array(players).fill(null) };
    secs(s, 'clock', o.now);
    return s;
  },
  act(s, p, m, now) {
    const text = line(m.text, 100);
    if (m.do === 'ask' && p === s.turn && text && !s.asked) { s.asked = text; say(s, p, `${text}?`.replace(/\?\?$/, '?')); secs(s, 'clock', now); return true; }
    if (m.do === 'guess' && p === s.turn && text) {
      const ok = guessed(text, s.roles[p]);
      say(s, p, `Я ${text}: ${ok ? 'так' : 'ні'}`);
      if (ok) end(s, [p]); else nextAsker(s, now);
      return true;
    }
    if (m.do !== 'choose' || p === s.turn || !s.asked || s.answers[p] !== null || (m.id !== 'yes' && m.id !== 'no')) return false;
    s.answers[p] = m.id === 'yes';
    say(s, p, m.id === 'yes' ? 'Так' : 'Ні');
    // «Ні» ends the turn; «так» from everybody lets the same player ask again.
    const others = seats(s).filter((x) => x !== s.turn);
    if (others.every((x) => s.answers[x] !== null)) {
      if (others.filter((x) => s.answers[x]).length * 2 > others.length) { s.asked = ''; s.answers.fill(null); secs(s, 'clock', now); } else nextAsker(s, now);
    }
    return true;
  },
  late: nextAsker,
  left(s, p, now) { if (s.turn === p) nextAsker(s, now); },
  view(s, p, now): Screen {
    const my = p === s.turn && !s.over;
    return {
      ...frame(s, now), title: my ? 'Ваша черга питати' : `Питає {${s.turn}}`, turn: s.turn,
      say: s.over ? '' : my ? (s.asked ? 'Чекаємо на відповіді' : 'Спитайте так, щоб відповісти «так» чи «ні», або назвіть себе') : s.asked ? (s.answers[p] === null ? 'Відповідайте' : 'Чекаємо на інших') : `{${s.turn}} думає`,
      card: s.over ? { label: 'Ви були', big: s.roles[p] } : { label: 'Ви', big: '?', note: 'Інші бачать, хто ви' },
      grid: { cols: 2, cells: seats(s).filter((x) => x !== p).map((x) => ({ id: `p${x}`, text: s.roles[x], mark: `{${x}}` })) },
      choices: !s.over && !my && s.asked && s.answers[p] === null ? [{ id: 'yes', label: 'Так', can: true }, { id: 'no', label: 'Ні', can: true }] : undefined,
      input: my && !s.asked ? { do: 'ask', label: 'Запитання або хто ви', button: 'Спитати', max: 100, alt: { do: 'guess', label: 'Це я' } } : undefined,
      outro: s.over ? seats(s).map((x) => `{${x}}: ${s.roles[x]}`).join('; ') : undefined,
    };
  },
});

/* ---------- Funny answers ---------- */
export interface Jest extends Base { deck: string[]; prompt: string; phase: 'write' | 'vote' | 'show'; texts: (string | null)[]; order: number[]; votes: (number | null)[]; score: number[]; round: number }
const PAUSE = 7000;
function ask(s: Jest, now: number): void { s.prompt = s.deck.pop() ?? ''; s.texts.fill(null); s.votes.fill(null); s.phase = 'write'; secs(s, 'clock', now); }
function ballot(s: Jest, now: number): void {
  s.order = shuffle(s.texts.map((t, p) => (t ? p : -1)).filter((p) => p >= 0), s.rand);
  if (s.order.length < 2) return tally(s, now);
  s.phase = 'vote'; s.until = now + 45_000;
}
function tally(s: Jest, now: number): void {
  for (const p of seats(s)) if (s.votes[p] !== null) s.score[s.votes[p]!]++;
  s.phase = 'show'; s.until = now + PAUSE;
}
const allWrote = (s: Jest) => seats(s).every((p) => s.texts[p] !== null);
const allVoted = (s: Jest) => seats(s).every((p) => s.votes[p] !== null || !s.order.some((x) => x !== p));
export const jest = rules<Jest>({
  min: 3,
  start(players, o) {
    const b = base(players, o, { rounds: '3', clock: '60' });
    const s: Jest = { ...b, deck: shuffle([...PROMPTS], o.rand), prompt: '', phase: 'write', texts: Array(players).fill(null), order: [], votes: Array(players).fill(null), score: Array(players).fill(0), round: 0 };
    ask(s, o.now);
    return s;
  },
  act(s, p, m, now) {
    const text = line(m.text, 80);
    if (m.do === 'say' && s.phase === 'write' && text && s.texts[p] === null) { s.texts[p] = text; if (allWrote(s)) ballot(s, now); return true; }
    const at = Number(m.id);
    if (m.do !== 'choose' || s.phase !== 'vote' || at === p || !s.order.includes(at) || s.votes[p] !== null) return false;
    s.votes[p] = at;
    if (allVoted(s)) tally(s, now);
    return true;
  },
  late(s, now) {
    if (s.phase === 'write') return ballot(s, now);
    if (s.phase === 'vote') return tally(s, now);
    if (++s.round >= Number(s.opts.rounds) || !s.deck.length) return end(s, best(s, s.score));
    ask(s, now);
  },
  left(s, _p, now) {
    if (s.phase === 'write' && allWrote(s)) ballot(s, now);
    else if (s.phase === 'vote' && allVoted(s)) tally(s, now);
  },
  view(s, p, now): Screen {
    const n = (x: number) => seats(s).filter((v) => s.votes[v] === x).length;
    return {
      ...frame(s, now), title: `Раунд ${Math.min(s.round + 1, Number(s.opts.rounds))} з ${s.opts.rounds}`, turn: null, score: s.score,
      say: s.over ? '' : s.phase === 'write' ? (s.texts[p] === null ? 'Напишіть найсмішнішу відповідь' : 'Чекаємо на інших') : s.phase === 'vote' ? (s.votes[p] === null ? 'Оберіть найкращу чужу' : 'Чекаємо на інших') : 'Голоси пораховано',
      card: { label: 'Завдання', big: s.prompt },
      choices: s.phase === 'write' ? undefined : s.order.map((x) => ({ id: String(x), label: s.texts[x] ?? '', on: s.votes[p] === x, can: s.phase === 'vote' && x !== p && s.votes[p] === null, note: s.phase === 'show' || s.over ? `{${x}}: ${n(x)}` : x === p ? 'ваша' : undefined })),
      input: !s.over && s.phase === 'write' && s.texts[p] === null ? { do: 'say', label: 'Ваша відповідь', button: 'Здати', max: 80 } : undefined,
    };
  },
});
