import type { CSSProperties } from 'react';
import { COLS, type Disc } from '../game/boards';
import type { Cell } from '../game/logic';

/** Noughts and crosses on a carved wooden board. `mine` is false while the other player thinks. */
export const TicTacToe = ({ cells, mine, onMove }: { cells: Cell[]; mine: boolean; onMove: (at: number) => void }) => (
  <div className="board-fit"><div className="board ttt">{cells.map((c, i) => (
    <button key={i} aria-label={`Клітинка ${i + 1}${c ? `: ${c}` : ''}`} disabled={!mine || !!c} onClick={() => onMove(i)}>{c === 'X' ? <span className="piece-x" /> : c === 'O' ? <span className="piece-o" /> : null}</button>
  ))}</div></div>
);

/** Four in a row: a disc falls into the column that was pressed. */
export const Four = ({ discs, mine, onMove }: { discs: Disc[]; mine: boolean; onMove: (col: number) => void }) => (
  <div className="board-fit"><div className="four">{discs.map((v, i) => (
    <button key={i} aria-label={`Стовпець ${(i % COLS) + 1}`} disabled={!mine || !!discs[i % COLS]} onClick={() => onMove(i % COLS)}>{v > 0 && <span className="disc" style={{ '--c': v === 1 ? '#c21a45' : '#e8b040', '--from': `${-110 * (Math.floor(i / COLS) + 1)}%` } as CSSProperties} />}</button>
  ))}</div></div>
);
