import { useEffect, useRef, type ReactNode } from 'react';
import type { Appearance } from '../models/look';
import { Shot } from './Shot';

export interface SeatInfo {
  name: string;
  /** Who this is to the player. `player`: somebody else in a company game. */
  role?: 'me' | 'rival' | 'computer' | 'bar' | 'player';
  /** The hero's looks, when the hall knows them; otherwise the first letter of the name stands in. */
  look?: Appearance;
  score?: ReactNode;
  /** One short fact: the ball group, the number of cards, «Вийшов». */
  note?: string;
  turn?: boolean;
  /** What the turn is called here: «Пояснює», «Відбивається». */
  turnWord?: string;
  /** Seconds left of the turn, where there is a clock. */
  seconds?: number;
  host?: boolean;
  team?: { id: number; name: string };
  gone?: boolean;
}

const ROLE = { me: 'Ви', rival: 'Суперник', computer: 'Комп’ютер', bar: 'Бар', player: '' } as const;

/** One player of a game: face, name, who they are, the score, and whether it is their turn (in words and a mark, not only colour). */
export function Seat({ name, role = 'player', look, score, note, turn, turnWord, seconds, host, team, gone }: SeatInfo) {
  const who = [ROLE[role] === name ? '' : ROLE[role], host ? 'господар' : '', team?.name ?? '', note ?? ''].filter(Boolean).join(' · ');
  return (
    <li className="seat" data-me={role === 'me'} data-turn={!!turn} data-team={team?.id} data-gone={!!gone} aria-current={turn ? 'true' : undefined}>
      <span className="seat-face" aria-hidden><b>{(name.trim()[0] ?? '?').toUpperCase()}</b>{look && <Shot of={{ look, frame: 'face' }} className="seat-shot" />}</span>
      <span className="seat-text">
        <b className="seat-name">{name}</b>
        {who && <small>{who}</small>}
        {turn && <em className="seat-turn">{turnWord ?? (role === 'me' ? 'Ваш хід' : 'Ходить')}{seconds !== undefined && <span className="seat-clock"> {seconds} с</span>}</em>}
      </span>
      {score !== undefined && <span className="seat-score">{score}</span>}
    </li>
  );
}

/** The players of one game: a row above the table on a phone, a column beside it on a wide or lying screen. The one whose turn it is stays in view. */
export function Seats({ children, label = 'Гравці' }: { children: ReactNode; label?: string }) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const box = list.current, now = box?.querySelector<HTMLElement>('[data-turn="true"]');
    if (box && now) box.scrollTo({ left: now.offsetLeft - (box.clientWidth - now.clientWidth) / 2, top: now.offsetTop - (box.clientHeight - now.clientHeight) / 2 });
  });
  return <ul ref={list} className="seats" aria-label={label}>{children}</ul>;
}
