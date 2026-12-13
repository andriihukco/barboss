import type { ReactNode } from 'react';
import { PLAYER, said } from '../game/hotseat';
import { GameEnd } from './GameScreen';
import { Seat, Seats } from './Seat';

/** The two players of a game on one device: whose turn it is is marked on the card. */
export const LocalSeats = ({ turn }: { turn: 0 | 1 | null }) => <Seats><Seat role="player" name={PLAYER[0]} turn={turn === 0} /><Seat role="player" name={PLAYER[1]} turn={turn === 1} /></Seats>;

/** The end of a game on one device: who won, then again or out. Nothing is paid and nothing is kept. */
export function LocalEnd({ winner, onAgain, onClose, children }: { winner: 0 | 1 | 'draw'; onAgain: () => void; onClose: () => void; children?: ReactNode }) {
  return (
    <GameEnd outcome={winner === 'draw' ? 'draw' : 'won'} note={`${said(winner)}. Гра на одному пристрої: без призу й рекордів`}>
      {children}
      <button className="btn btn-primary mb-2 w-full" autoFocus onClick={onAgain}>Ще раз</button>
      <button className="btn btn-ghost w-full" onClick={onClose}>Вийти</button>
    </GameEnd>
  );
}
