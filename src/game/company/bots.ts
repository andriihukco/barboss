import type { Msg } from '../party';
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
};
