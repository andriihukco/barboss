import { useState } from 'react';
import { RANKS, SUITS, beats, rank, suit } from '../game/durak';
import './games.css';
import './party.css';

export interface DurakView {
  hand: number[]; counts: number[]; deck: number; trump: number; trumpCard: number | null; table: { a: number; d: number | null }[];
  attacker: number; defender: number; passed: boolean[]; taking: boolean; limit: number; out: number[]; gone: boolean[]; loser: number | null; over: boolean; left: number;
}

/** One card, face up: rank and suit in the corner, the suit large in the middle. Red suits also differ by their sign, never by colour alone. */
export function Card({ c, small, play, picked, onPick }: { c: number; small?: boolean; play?: boolean; picked?: boolean; onPick?: () => void }) {
  const red = suit(c) >= 2, label = `${RANKS[rank(c)]} ${['піки', 'трефи', 'бубни', 'чирви'][suit(c)]}`;
  const face = <><b>{RANKS[rank(c)]}<i>{SUITS[suit(c)]}</i></b><span aria-hidden>{SUITS[suit(c)]}</span></>;
  return onPick
    ? <button className="pcard" data-red={red} data-small={small} data-play={play} aria-pressed={picked} aria-label={label} disabled={!play} onClick={onPick}>{face}</button>
    : <div className="pcard" data-red={red} data-small={small} role="img" aria-label={label}>{face}</div>;
}

const cardsWord = (n: number) => `${n} ${n === 1 ? 'карта' : n > 0 && n < 5 ? 'карти' : 'карт'}`;
const roleOf = (v: DurakView, p: number) => (v.gone[p] ? 'Вийшов' : v.out.includes(p) ? 'Без карт' : p === v.defender ? (v.taking ? 'Бере' : 'Відбивається') : v.passed[p] ? 'Бито' : p === v.attacker ? 'Ходить' : '');
/** One player's card at the table: how many cards, what they do, and the clock of whoever is expected to move. */
export function durakSeat(v: DurakView, p: number) {
  const open = v.table.some((t) => t.d === null), turn = !v.over && !v.gone[p] && p === (v.table.length && open && !v.taking ? v.defender : v.attacker);
  return { gone: v.gone[p], turn, turnWord: p === v.defender ? 'Відбивається' : 'Ходить', seconds: turn && v.left > 0 ? v.left : undefined, note: [v.gone[p] || v.out.includes(p) ? '' : cardsWord(v.counts[p]), turn ? '' : roleOf(v, p)].filter(Boolean).join(' · ') };
}

const sortHand = (h: number[], trump: number) => [...h].sort((a, b) => (suit(a) === trump ? 100 : suit(a) * 10) + rank(a) - ((suit(b) === trump ? 100 : suit(b) * 10) + rank(b)));

/** Durak at the table: the others round the top, the table in the middle, your hand at the bottom within thumb reach. */
export function Durak({ v, seat, names, sending, onMove, others: list = true }: { v: DurakView; seat: number; names: string[]; sending?: boolean; onMove: (m: object) => void; /** Off when the game screen shows the players itself. */ others?: boolean }) {
  const [target, setTarget] = useState<number | null>(null);
  const me = seat, defending = me === v.defender, out = v.out.includes(me) || v.gone[me], open = v.table.filter((t) => t.d === null).length;
  const ranks = new Set(v.table.flatMap((t) => (t.d === null ? [rank(t.a)] : [rank(t.a), rank(t.d)])));
  const room = v.table.length < v.limit && open < v.counts[v.defender];
  const aim = target !== null && v.table[target]?.d === null ? target : v.table.findIndex((t) => t.d === null);
  const playable = (c: number) => !sending && !v.over && !out && (defending ? !v.taking && aim >= 0 && beats(v.table[aim].a, c, v.trump) : !v.table.length ? me === v.attacker : room && ranks.has(rank(c)));
  const play = (c: number) => { if (defending) { onMove({ do: 'defend', at: aim, card: c }); setTarget(null); } else onMove({ do: 'attack', card: c }); };
  const name = (p: number) => names[p] ?? 'Гість';
  const canPass = !defending && !out && v.table.length > 0 && !v.passed[me] && (!open || v.taking);
  const say = v.over ? '' : out ? 'Ви вийшли з гри. Дивіться, хто залишиться' : defending ? (v.taking ? 'Ви берете. Інші можуть підкинути' : open ? 'Відбивайтеся або беріть' : 'Усе відбито') : !v.table.length ? (me === v.attacker ? 'Ваш хід: покладіть карту' : `Ходить ${name(v.attacker)}`) : v.taking ? `${name(v.defender)} бере. Підкиньте або досить` : open ? `Відбивається ${name(v.defender)}` : 'Підкиньте карту такої ж вартості або скажіть «Бито»';
  const others = names.map((_, p) => p).filter((p) => p !== me);
  return (
    <div className="durak">
      {list && <ul className="durak-others" aria-label="Гравці">{others.map((p) => (
        <li key={p} data-on={p === v.attacker || p === v.defender} data-gone={v.gone[p]}>
          <b className="truncate">{name(p)}</b><span>{cardsWord(v.counts[p])}</span><i>{roleOf(v, p)}</i>
        </li>))}</ul>}
      <div className="durak-mid">
        <div className="durak-deck" aria-label={v.deck ? `У колоді ${v.deck}, козир ${SUITS[v.trump]}` : `Колода скінчилася, козир ${SUITS[v.trump]}`}>
          {v.trumpCard !== null && <Card c={v.trumpCard} small />}
          {v.deck > 1 && <div className="pback" aria-hidden><span>{v.deck}</span></div>}
          {!v.deck && <b className="durak-trump" aria-hidden>{SUITS[v.trump]}</b>}
        </div>
        <ol className="durak-table" aria-label="Стіл">{v.table.map((t, i) => (
          <li key={i}>
            <button className="durak-pair" aria-pressed={aim === i && defending && t.d === null} disabled={!defending || t.d !== null || v.taking} aria-label={t.d === null ? 'Відбити цю карту' : 'Відбито'} onClick={() => setTarget(i)}>
              <Card c={t.a} small />{t.d !== null && <span className="durak-over"><Card c={t.d} small /></span>}
            </button>
          </li>))}
          {!v.table.length && <li className="durak-empty">Стіл порожній</li>}
        </ol>
      </div>
      <p className="game-note" role="status">{say}{!v.over && v.left > 0 && v.left <= 15 ? ` · ${v.left} с` : ''}</p>
      <div className="durak-bottom">
        <div className="durak-acts">
          {defending && !v.taking && open > 0 && <button className="btn btn-ghost" disabled={sending} onClick={() => onMove({ do: 'take' })}>Беру</button>}
          {canPass && <button className="btn btn-primary" disabled={sending} onClick={() => onMove({ do: 'pass' })}>{v.taking ? 'Досить' : 'Бито'}</button>}
        </div>
        <div className="durak-hand" aria-label="Ваші карти">{sortHand(v.hand, v.trump).map((c) => <Card key={c} c={c} play={playable(c)} onPick={() => play(c)} />)}</div>
      </div>
    </div>
  );
}
