import { beats, rank, suit, type Durak } from '../durak';
import type { Msg } from '../party';
import { fits, rankOf, COLOURS, type Bluff, type Shed } from './cards';
import { seats } from './screen';
import type { Cities, Quiz } from './teams';
import { ABC, type Hang, type Jest, type Spy } from './talk';

/**
 * Computer guests at a company table. A bot is asked for one move for its seat, now and then; it plays by the same rules as a person
 * (the move goes through the game's own `act`). It reads the state, but it never plays better than a keen guest: a bot is there to fill a seat.
 */
export type Bot = (s: never, seat: number, rand: () => number) => Msg | null;
const pick = <T,>(a: readonly T[], rand: () => number): T | undefined => a[Math.floor(rand() * a.length)];

/** Letters in the order Ukrainian words use them most. */
const COMMON = 'оаніт рвескдмпуязьбгйчюхцшжїєщфґ'.replace(' ', '');
export const FUNNY = [
  'Три коти й одна дуже серйозна сковорідка', 'Те, про що мовчить моя бабуся', 'Борщ, але зовсім іншою мовою', 'Дядько Микола, який усе знав наперед',
  'Лисий їжак у вишиванці', 'Просто скажіть, що це була не я', 'Цибуля. Завжди цибуля', 'Сусідський пилосос о шостій ранку', 'Мій начальник у відпустці',
  'Пів королівства за кусок піци', 'Ну, це залежить від курсу гривні', 'Голуб, що все бачив', 'Крапка. Кома. Мінус. Огірочок', 'Чарівний пендель із доставкою',
  'Тільки не кажіть мамі', 'Пінгвін на самокаті', 'Той самий диван, що вдома', 'Баба Нюра й три її ноутбуки', 'Кава, а потім ще кава', 'Вуйко з трактором',
];
export const ASKS = ['Ви тут часто буваєте?', 'Це місце людне?', 'Тут можна голосно говорити?', 'Туди ходять із дітьми?', 'Тут потрібен квиток?', 'Там холодно чи тепло?'];

export const BOTS: Record<string, Bot> = {
  quiz: ((s: Quiz, seat, rand) => {
    if (s.over || s.phase !== 'ask' || s.picked[seat] !== null) return null;
    const right = s.deck[s.at].right;
    // About two answers in three are right.
    return { do: 'choose', id: String(rand() < 0.65 ? right : pick([0, 1, 2, 3].filter((i) => i !== right), rand)) };
  }) as Bot,
  cities: ((s: Cities, seat, rand) => {
    if (s.over || s.teams[seat] !== s.team) return null;
    const free = [...s.list.keys()].filter((c) => !s.used.includes(c) && (!s.letter || c.startsWith(s.letter)));
    const city = pick(free, rand);
    return city ? { do: 'say', text: s.list.get(city) } : null;
  }) as Bot,
  hang: ((s: Hang, seat, rand) => {
    if (s.over || s.turn !== seat) return null;
    const letter = pick([...COMMON].filter((c) => !s.tried.includes(c)).slice(0, 3), rand);
    return letter ? { do: 'pick', id: String(ABC.indexOf(letter)) } : null;
  }) as Bot,
  jest: ((s: Jest, seat, rand) => {
    if (s.over) return null;
    if (s.phase === 'write') return s.texts[seat] === null ? { do: 'say', text: pick(FUNNY.filter((t) => !s.texts.includes(t)), rand) ?? FUNNY[0] } : null;
    if (s.phase === 'vote' && s.votes[seat] === null) { const x = pick(s.order.filter((p) => p !== seat), rand); return x === undefined ? null : { do: 'choose', id: String(x) }; }
    return null;
  }) as Bot,
  spy: ((s: Spy, seat, rand) => {
    if (s.over) return null;
    if (s.phase === 'vote') { if (s.votes[seat] !== null) return null; const x = pick(seats(s).filter((p) => p !== seat), rand); return x === undefined ? null : { do: 'choose', id: String(x) }; }
    // A bot asks a question now and then, so the table is not silent; it never calls the vote or names the place.
    return rand() < 0.4 ? { do: 'say', text: pick(ASKS, rand) } : null;
  }) as Bot,
  durak: ((s: Durak, seat, rand) => {
    if (s.over || s.gone[seat] || s.out.includes(seat)) return null;
    const hand = s.hands[seat], unbeaten = s.table.filter((t) => t.d === null);
    // Trumps cost more than other cards, and a high card costs more than a low one.
    const cost = (c: number) => (suit(c) === s.trump ? 100 : 0) + rank(c);
    const cheapest = (cards: number[]) => [...cards].sort((a, b) => cost(a) - cost(b))[0];
    if (seat === s.defender) {
      if (s.taking || !unbeaten.length) return null;
      const at = s.table.findIndex((t) => t.d === null), card = cheapest(hand.filter((c) => beats(s.table[at].a, c, s.trump)));
      // Sometimes it takes rather than spend a trump on a small card.
      if (card === undefined || (suit(card) === s.trump && rank(s.table[at].a) < 3 && rand() < 0.5)) return { do: 'take' };
      return { do: 'defend', at, card };
    }
    if (!s.table.length) return seat === s.attacker && hand.length ? { do: 'attack', card: cheapest(hand) } : null;
    // Others may add only while the defender is not busy with an unbeaten card, and never past what they could answer.
    if (unbeaten.length && !s.taking) return null;
    if (s.passed[seat]) return null;
    const ranks = new Set(s.table.flatMap((t) => (t.d === null ? [rank(t.a)] : [rank(t.a), rank(t.d)])));
    const room = s.table.length < s.limit && unbeaten.length < s.hands[s.defender].length;
    const add = room ? cheapest(hand.filter((c) => ranks.has(rank(c)) && suit(c) !== s.trump)) : undefined;
    return add !== undefined && rand() < 0.7 ? { do: 'attack', card: add } : { do: 'pass' };
  }) as Bot,
  bluff: ((s: Bluff, seat, rand) => {
    if (s.over || s.turn !== seat) return null;
    const hand = s.hands[seat], settled = !!s.last && !s.hands[s.last.by].length;
    // Somebody is about to win on a claim: the last chance to look at it.
    // (Its own claim it leaves alone: if nobody doubts it, the clock ends the game.)
    const other = !!s.last && s.last.by !== seat;
    if (settled || !hand.length) return other ? { do: 'doubt' } : null;
    const count = (r: string) => hand.filter((c) => rankOf(c) === r);
    if (!s.claim) {
      // The most common rank in the hand, told honestly.
      const best = [...new Set(hand.map(rankOf))].sort((a, b) => count(b).length - count(a).length)[0];
      return { do: 'put', id: best, ids: count(best).map(String) };
    }
    const own = count(s.claim);
    if (own.length && rand() < 0.75) return { do: 'put', ids: own.map(String) };
    if (other && rand() < 0.45) return { do: 'doubt' };
    // A lie: one card that is not what was claimed.
    const fake = hand.find((c) => rankOf(c) !== s.claim) ?? hand[0];
    return { do: 'put', ids: [String(fake)] };
  }) as Bot,
  shed: ((s: Shed, seat, rand) => {
    if (s.over || s.turn !== seat) return null;
    const hand = s.hands[seat], fit = hand.filter((c) => fits(s, c));
    if (fit.length) {
      // Plain cards first; a wild card or a +4 only when nothing else goes.
      const plain = fit.filter((c) => c.c), card = pick(plain.length ? plain : fit, rand)!;
      const colours = COLOURS.map((c) => ({ c, n: hand.filter((x) => x.c === c).length })).sort((a, b) => b.n - a.n);
      return { do: 'put', ids: [card.id], id: card.c || colours[0].c };
    }
    return { do: s.owed || !s.drew ? 'draw' : 'pass' };
  }) as Bot,
};
