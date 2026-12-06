import { shuffle, type Msg, type PartyRules } from './party';

/**
 * Durak with throwing in ("підкидний"), 36 cards, 2 to 6 players.
 * A card is a number 0..35: suit = floor(card / 9), rank = card % 9, where rank 0 is a six and 8 an ace.
 */
export const SUITS = ['♠', '♣', '♦', '♥'] as const;
export const RANKS = ['6', '7', '8', '9', '10', 'В', 'Д', 'К', 'Т'] as const;
export const suit = (c: number) => Math.floor(c / 9), rank = (c: number) => c % 9;
export const cardName = (c: number) => `${RANKS[rank(c)]}${SUITS[suit(c)]}`;
/** Does `d` beat `a`? */
export const beats = (a: number, d: number, trump: number) => (suit(d) === suit(a) ? rank(d) > rank(a) : suit(d) === trump);
/** Seconds the defender has to answer, and the attackers to add a card or say «Бито». */
export const DEFEND = 30, ADD = 12;

export interface Durak {
  deck: number[]; trump: number; /** The bottom card, face up under the deck. */ trumpCard: number;
  hands: number[][]; table: { a: number; d: number | null }[];
  attacker: number; defender: number; /** Who has said «Бито» since the table last changed. */ passed: boolean[];
  taking: boolean; /** Most attacking cards this round: the defender's hand when it began, at most 6. */ limit: number;
  /** Seats that have no cards left, in the order they went out. */ out: number[]; gone: boolean[];
  loser: number | null; over: boolean; until: number;
  /** Changes with every move, so the screen knows what to animate. */ n: number;
}

const playing = (s: Durak, p: number) => !s.gone[p] && !s.out.includes(p);
const nextFrom = (s: Durak, p: number) => { const k = s.hands.length; for (let i = 1; i <= k; i++) { const q = (p + i) % k; if (playing(s, q)) return q; } return p; };
const left = (s: Durak) => s.hands.map((_, p) => p).filter((p) => playing(s, p));
const attackers = (s: Durak) => left(s).filter((p) => p !== s.defender);
const unbeaten = (s: Durak) => s.table.filter((t) => t.d === null).length;
/** Everyone who could still add a card has said «Бито» (an empty hand has nothing to add). */
const allPassed = (s: Durak) => attackers(s).every((q) => s.passed[q] || !s.hands[q].length);

/** Fill hands to six: the attacker first, the others in turn, the defender last. */
function draw(s: Durak): void {
  const order = [s.attacker, ...left(s).filter((p) => p !== s.attacker && p !== s.defender), s.defender];
  for (const p of order) while (s.hands[p].length < 6 && s.deck.length) s.hands[p].push(s.deck.shift()!);
}
/** Players with no cards and no deck to draw from are out; the last one holding cards is the durak. */
function settle(s: Durak): void {
  if (!s.deck.length) for (const p of left(s)) if (!s.hands[p].length) s.out.push(p);
  const rest = left(s);
  if (rest.length <= 1) { s.over = true; s.loser = rest[0] ?? null; }
}
function round(s: Durak, now: number): void {
  s.table = []; s.taking = false; s.passed = s.hands.map(() => false);
  s.limit = Math.min(6, s.hands[s.defender].length); s.until = now + DEFEND * 1000; s.n++;
}
function endRound(s: Durak, now: number): void {
  const took = s.taking, d = s.defender;
  if (took) { s.hands[d].push(...s.table.flatMap((t) => (t.d === null ? [t.a] : [t.a, t.d]))); }
  draw(s); settle(s);
  if (s.over) { s.table = []; s.n++; return; }
  // After taking, the defender skips the attack; after beating everything, the defender attacks.
  s.attacker = took ? nextFrom(s, d) : playing(s, d) ? d : nextFrom(s, d);
  s.defender = nextFrom(s, s.attacker);
  round(s, now);
}

export const durak: PartyRules<Durak> = {
  start(players, { rand, now }) {
    const deck = shuffle([...Array(36).keys()], rand), trumpCard = deck[deck.length - 1], trump = suit(trumpCard);
    const hands = Array.from({ length: players }, () => deck.splice(0, 6).sort((a, b) => a - b));
    // The lowest trump leads.
    let attacker = 0, low = 99;
    hands.forEach((h, p) => h.forEach((c) => { if (suit(c) === trump && rank(c) < low) { low = rank(c); attacker = p; } }));
    const s: Durak = { deck, trump, trumpCard, hands, table: [], attacker, defender: (attacker + 1) % players, passed: [], taking: false, limit: 6, out: [], gone: hands.map(() => false), loser: null, over: false, until: 0, n: 0 };
    round(s, now);
    return s;
  },
  act(s, p, m, now) {
    if (s.over || !playing(s, p)) return false;
    const hand = s.hands[p], card = Number(m.card), has = Number.isInteger(card) && hand.includes(card);
    const take = (c: number) => hand.splice(hand.indexOf(c), 1);
    if (m.do === 'attack') {
      if (p === s.defender || !has) return false;
      if (!s.table.length ? p !== s.attacker : !s.table.some((t) => rank(t.a) === rank(card) || (t.d !== null && rank(t.d) === rank(card)))) return false;
      if (s.table.length >= s.limit || unbeaten(s) >= s.hands[s.defender].length) return false;
      take(card); s.table.push({ a: card, d: null }); s.passed = s.passed.map(() => false); s.n++;
      if (!s.taking) s.until = now + DEFEND * 1000;
      return true;
    }
    if (m.do === 'defend') {
      const at = Number(m.at), t = s.table[at];
      if (p !== s.defender || s.taking || !has || !t || t.d !== null || !beats(t.a, card, s.trump)) return false;
      take(card); t.d = card; s.passed = s.passed.map(() => false); s.n++;
      s.until = now + (unbeaten(s) ? DEFEND : ADD) * 1000;
      if (!unbeaten(s) && (allPassed(s) || !s.hands[p].length)) endRound(s, now);
      return true;
    }
    if (m.do === 'take') {
      if (p !== s.defender || s.taking || !unbeaten(s)) return false;
      s.taking = true; s.passed = s.passed.map(() => false); s.until = now + ADD * 1000; s.n++;
      if (allPassed(s)) endRound(s, now);
      return true;
    }
    if (m.do === 'pass') {
      if (p === s.defender || !s.table.length || s.passed[p] || (unbeaten(s) && !s.taking)) return false;
      s.passed[p] = true;
      if (allPassed(s)) endRound(s, now);
      return true;
    }
    return false;
  },
  tick(s, now) {
    if (s.over || now < s.until) return false;
    // Time is up: a defender who has not beaten everything takes the cards; otherwise the round is over.
    if (!s.table.length) {
      // The leader did not lead: the smallest card goes by itself.
      const h = s.hands[s.attacker], c = [...h].sort((a, b) => (suit(a) === s.trump ? 100 : 0) + rank(a) - ((suit(b) === s.trump ? 100 : 0) + rank(b)))[0];
      if (c === undefined) return false;
      h.splice(h.indexOf(c), 1); s.table.push({ a: c, d: null }); s.until = now + DEFEND * 1000; s.n++;
      return true;
    }
    if (unbeaten(s) && !s.taking) s.taking = true;
    endRound(s, now);
    return true;
  },
  leave(s, p, now) {
    if (s.over || s.gone[p]) return;
    s.gone[p] = true; s.hands[p] = [];
    const rest = left(s);
    if (rest.length <= 1) { s.over = true; s.loser = null; s.n++; return; }
    if (p === s.defender || p === s.attacker) {
      // The round cannot go on without them: its cards are put away and the next player leads.
      s.attacker = p === s.attacker ? nextFrom(s, p) : s.attacker; s.defender = nextFrom(s, s.attacker); s.table = [];
      draw(s); settle(s);
      if (s.over) { s.n++; return; }
      s.defender = nextFrom(s, s.attacker); round(s, now);
    } else if (s.table.length && allPassed(s) && (!unbeaten(s) || s.taking)) endRound(s, now);
  },
  view(s, p, now) {
    return {
      hand: s.hands[p] ?? [], counts: s.hands.map((h) => h.length), deck: s.deck.length, trump: s.trump, trumpCard: s.deck.length ? s.trumpCard : null,
      table: s.table, attacker: s.attacker, defender: s.defender, passed: s.passed, taking: s.taking, limit: s.limit,
      out: s.out, gone: s.gone, loser: s.loser, over: s.over, left: Math.max(0, Math.ceil((s.until - now) / 1000)), n: s.n,
    } satisfies Msg;
  },
  result(s) { return s.over ? { winners: s.loser === null && s.gone.some(Boolean) ? [] : s.out.slice(0, 1), fair: !s.gone.some(Boolean) || s.loser !== null } : null; },
};
