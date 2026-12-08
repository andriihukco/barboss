/** Two card games: «Вірю — не вірю» and «Скидай», where a card goes on one of the same colour or sign. */
import { after, base, end, frame, rules, say, seats, secs, shuffle, type Base, type HandCard, type Screen } from './screen';

/* ---------- Believe it or not ---------- */
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'В', 'Д', 'К', 'Т'];
const SUITS = ['♠', '♣', '♦', '♥'];
const NAMES: Record<string, string> = { '2': 'двійки', '3': 'трійки', '4': 'четвірки', '5': 'п’ятірки', '6': 'шістки', '7': 'сімки', '8': 'вісімки', '9': 'дев’ятки', '10': 'десятки', В: 'валети', Д: 'дами', К: 'королі', Т: 'тузи' };
export const rankOf = (c: number) => RANKS[c % 13];
const face = (c: number) => `${rankOf(c)}${SUITS[Math.floor(c / 13)]}`;
export interface Bluff extends Base { hands: number[][]; pile: number[]; turn: number; claim: string; last: { by: number; cards: number[] } | null }
/** The one who emptied their hand wins as soon as the next player lets the claim stand. */
const settled = (s: Bluff) => !!s.last && !s.hands[s.last.by].length && !s.gone[s.last.by];
export const bluff = rules<Bluff>({
  min: 2,
  start(players, o) {
    const b = base(players, o, { deck: '36', clock: '45' });
    const deck = shuffle(Array.from({ length: 52 }, (_, i) => i).filter((c) => b.opts.deck === '52' || c % 13 >= 4), o.rand);
    const hands = Array.from({ length: players }, () => [] as number[]);
    deck.forEach((c, i) => hands[i % players].push(c));
    for (const h of hands) h.sort((x, y) => (x % 13) - (y % 13));
    const s: Bluff = { ...b, hands, pile: [], turn: Math.floor(o.rand() * players), claim: '', last: null };
    secs(s, 'clock', o.now);
    return s;
  },
  act(s, p, m, now) {
    if (p !== s.turn) return false;
    if (m.do === 'doubt') {
      if (!s.last) return false;
      const lied = s.last.cards.some((c) => rankOf(c) !== s.claim), loser = lied ? s.last.by : p;
      say(s, p, `Не вірю. Там ${s.last.cards.map(face).join(' ')}: ${lied ? 'обман' : 'правда'}`);
      if (!lied && !s.hands[s.last.by].length) { end(s, [s.last.by]); return true; }
      s.hands[loser].push(...s.pile); s.hands[loser].sort((x, y) => (x % 13) - (y % 13));
      s.pile = []; s.claim = ''; s.last = null;
      s.turn = lied ? p : after(s, p); secs(s, 'clock', now);
      return true;
    }
    if (m.do !== 'put' || !Array.isArray(m.ids)) return false;
    const cards = [...new Set(m.ids.map(Number))];
    if (!cards.length || cards.length > 4 || cards.some((c) => !s.hands[p].includes(c))) return false;
    // Whoever starts a pile names what it is made of; after that everybody claims the same.
    const claim = s.claim || String(m.id ?? '');
    if (!RANKS.includes(claim)) return false;
    if (settled(s)) { end(s, [s.last!.by]); return true; }
    s.claim = claim;
    s.hands[p] = s.hands[p].filter((c) => !cards.includes(c));
    s.pile.push(...cards); s.last = { by: p, cards };
    say(s, p, `Кладу ${cards.length}: ${NAMES[claim]}`);
    s.turn = after(s, p); secs(s, 'clock', now);
    return true;
  },
  late(s, now) {
    if (settled(s)) return end(s, [s.last!.by]);
    // A pile cannot be started for somebody who is away.
    s.turn = after(s, s.turn); secs(s, 'clock', now);
  },
  left(s, p, now) { s.hands[p] = []; if (s.last?.by === p) s.last = null; if (s.turn === p) { s.turn = after(s, p); secs(s, 'clock', now); } },
  view(s, p, now): Screen {
    const my = p === s.turn && !s.over, ranks = s.opts.deck === '52' ? RANKS : RANKS.slice(4);
    return {
      ...frame(s, now), title: s.claim ? `Кладуть: ${NAMES[s.claim]}` : 'Нова купка', turn: s.turn, score: s.hands.map((h) => h.length),
      say: s.over ? '' : !my ? `Хід: {${s.turn}}` : s.claim ? 'Покладіть карти або скажіть «Не вірю»' : 'Оберіть карти, потім назвіть, що це',
      card: { label: 'У купці', big: String(s.pile.length), note: s.last ? `Щойно поклали ${s.last.cards.length}: {${s.last.by}}` : 'карт' },
      hand: s.hands[p].map((c) => ({ id: String(c), text: rankOf(c), sign: SUITS[Math.floor(c / 13)], tone: c >= 26 ? 'red' : 'black', can: my })),
      multi: 4,
      actions: !my ? undefined : s.claim
        ? [{ do: 'put', label: 'Покласти', primary: true, take: true }, ...(s.last ? [{ do: 'doubt', label: 'Не вірю' }] : [])]
        : ranks.map((r) => ({ do: 'put', id: r, label: r, take: true })),
    };
  },
});

/* ---------- Shed your cards ---------- */
export const COLOURS = ['red', 'yellow', 'green', 'blue'] as const;
const COLOUR_SIGN: Record<string, string> = { red: '●', yellow: '▲', green: '■', blue: '◆' };
const COLOUR_NAME: Record<string, string> = { red: 'червоний ●', yellow: 'жовтий ▲', green: 'зелений ■', blue: 'синій ◆' };
/** `v`: 0–9, skip, turn round, +2, any colour, any colour +4. */
export interface Shed1 { id: number; c: string; v: string }
export interface Shed extends Base { deck: Shed1[]; pile: Shed1[]; hands: Shed1[][]; turn: number; way: 1 | -1; colour: string; owed: number; drew: boolean }
const label = (v: string) => ({ skip: 'Пропуск', back: 'Назад', two: '+2', wild: 'Колір', four: '+4' }[v] ?? v);
function fullDeck(): Shed1[] {
  const out: Omit<Shed1, 'id'>[] = [];
  for (const c of COLOURS) for (const v of ['0', ...Array(2).fill(['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'back', 'two']).flat() as string[]]) out.push({ c, v });
  for (let i = 0; i < 4; i++) out.push({ c: '', v: 'wild' }, { c: '', v: 'four' });
  return out.map((x, id) => ({ ...x, id }));
}
function take(s: Shed, p: number, n: number): void {
  for (let i = 0; i < n; i++) {
    // An empty deck is made again from the pile under the top card.
    if (!s.deck.length) s.deck = shuffle(s.pile.splice(0, s.pile.length - 1), s.rand);
    const c = s.deck.pop();
    if (c) s.hands[p].push(c);
  }
}
const step = (s: Shed, p: number) => { for (let k = 1; k <= s.players; k++) { const n = (((p + k * s.way) % s.players) + s.players) % s.players; if (!s.gone[n]) return n; } return p; };
function move(s: Shed, to: number, now: number): void { s.turn = to; s.drew = false; secs(s, 'clock', now); }
export function fits(s: Pick<Shed, 'pile' | 'colour' | 'owed' | 'opts'>, c: Shed1): boolean {
  const top = s.pile[s.pile.length - 1];
  // While cards are owed, only another +2 can answer a +2, and only where the table allows it.
  if (s.owed) return s.opts.stack === 'yes' && top.v === 'two' && c.v === 'two';
  return !c.c || c.c === s.colour || c.v === top.v;
}
export const shed = rules<Shed>({
  min: 2,
  start(players, o) {
    const b = base(players, o, { hand: '7', stack: 'yes', clock: '30' });
    const deck = shuffle(fullDeck(), o.rand);
    const s: Shed = { ...b, deck, pile: [], hands: Array.from({ length: players }, () => []), turn: Math.floor(o.rand() * players), way: 1, colour: '', owed: 0, drew: false };
    for (let p = 0; p < players; p++) take(s, p, Number(b.opts.hand));
    // The first card of the pile is a plain number.
    const at = s.deck.findIndex((c) => /^\d$/.test(c.v));
    s.pile = s.deck.splice(at, 1);
    s.colour = s.pile[0].c;
    secs(s, 'clock', o.now);
    return s;
  },
  act(s, p, m, now) {
    if (p !== s.turn) return false;
    if (m.do === 'draw') {
      if (s.owed) { take(s, p, s.owed); say(s, p, `Бере ${s.owed}`); s.owed = 0; move(s, step(s, p), now); return true; }
      if (s.drew) return false;
      take(s, p, 1); s.drew = true; say(s, p, 'Бере карту');
      return true;
    }
    if (m.do === 'pass') { if (!s.drew) return false; move(s, step(s, p), now); return true; }
    if (m.do !== 'put' || !Array.isArray(m.ids) || m.ids.length !== 1) return false;
    const card = s.hands[p].find((c) => c.id === Number(m.ids && (m.ids as unknown[])[0]));
    if (!card || !fits(s, card)) return false;
    const colour = card.c || String(m.id ?? '');
    if (!(COLOURS as readonly string[]).includes(colour)) return false;
    s.hands[p] = s.hands[p].filter((c) => c !== card);
    s.pile.push(card); s.colour = colour;
    say(s, p, `${label(card.v)} ${COLOUR_SIGN[colour]}`);
    if (!s.hands[p].length) { end(s, [p]); return true; }
    let next = step(s, p);
    if (card.v === 'back') { s.way = (-s.way) as 1 | -1; next = seats(s).length === 2 ? p : step(s, p); }
    if (card.v === 'skip') next = step(s, next);
    if (card.v === 'two') s.owed += 2;
    if (card.v === 'four') { take(s, next, 4); say(s, next, 'Бере 4'); next = step(s, next); }
    move(s, next, now);
    return true;
  },
  late(s, now) {
    take(s, s.turn, s.owed || (s.drew ? 0 : 1)); s.owed = 0;
    move(s, step(s, s.turn), now);
  },
  left(s, p, now) { s.deck.unshift(...s.hands[p]); s.hands[p] = []; if (s.turn === p) move(s, step(s, p), now); },
  view(s, p, now): Screen {
    const my = p === s.turn && !s.over, top = s.pile[s.pile.length - 1];
    const hand: HandCard[] = s.hands[p].map((c) => ({ id: String(c.id), text: label(c.v), sign: c.c ? COLOUR_SIGN[c.c] : '✱', tone: c.c === 'red' ? 'rose' : c.c || 'any', can: my && fits(s, c), wild: !c.c }));
    const wild = my && s.hands[p].some((c) => !c.c && fits(s, c));
    return {
      ...frame(s, now), title: `Колір: ${COLOUR_NAME[s.colour]}`, turn: s.turn, score: s.hands.map((h) => h.length),
      say: s.over ? '' : !my ? `Хід: {${s.turn}}` : s.owed ? `Відбийтеся +2 або візьміть ${s.owed}` : 'Покладіть карту того ж кольору чи знака',
      card: { label: 'Зверху', big: `${label(top.v)} ${COLOUR_SIGN[s.colour]}`, note: `У колоді: ${s.deck.length}` },
      hand, multi: 1,
      actions: !my ? undefined : [
        { do: 'put', label: 'Покласти', primary: true, take: true },
        ...(wild ? COLOURS.map((c) => ({ do: 'put', id: c, label: COLOUR_NAME[c], take: true, wild: true })) : []),
        s.drew ? { do: 'pass', label: 'Пас' } : { do: 'draw', label: s.owed ? `Взяти ${s.owed}` : 'Взяти карту' },
      ],
    };
  },
});
