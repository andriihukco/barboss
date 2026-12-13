import { useState } from 'react';
import { MATCHES, isBoard, type MatchGame } from '../game/games';
import { DUELS } from './Duel';
import { DUEL_COLORS, LaunchFrame, MATCH_COLORS, MATCH_SHELVES, Shelf, Tile } from './Launcher';
import type { DuelGame } from '../net/hall';

/**
 * «Грати з …»: what a player picks after clicking somebody in the bar, in the look of the launcher. Games that need a live person are offered only for a live person;
 * the quick duels also work against a computer guest.
 */
export function PlayWith({ name, real, onMatch, onDuel, onClose }: { name: string; real: boolean; onMatch: (g: MatchGame) => void; onDuel: (g: DuelGame) => void; onClose: () => void }) {
  const [go, setGo] = useState<string | null>(null);
  return (
    <LaunchFrame title="ОБЕРІТЬ ГРУ" kicker={`Гравець: ${name}`} label={`Грати з ${name}`} onClose={onClose}>
      {real && MATCH_SHELVES.map(([title, list, boards]) => (
        <Shelf key={title} title={title} count="2 гравці" note={boards ? `${name} отримає запрошення. Налаштування обираються перед грою` : `${name} отримає запрошення`}>
          {(list.split(' ') as MatchGame[]).map((g) => <Tile key={g} id={g} title={MATCHES[g].title} note={isBoard(g) ? 'Є налаштування' : 'Гра з людиною'} tone={MATCH_COLORS[g]} busy={go === g} locked={!!go} onGo={() => { setGo(g); onMatch(g); }} />)}
        </Shelf>
      ))}
      <Shelf title="Швидкі дуелі" count="2 гравці" note={real ? `Кілька хвилин, без налаштувань` : `${name} грає як комп’ютерний гість`}>
        {DUELS.map(([g, title, help]) => <Tile key={g} id={g} title={title} note={help} tone={DUEL_COLORS[g]} busy={go === g} locked={!!go} onGo={() => { setGo(g); onDuel(g); }} />)}
      </Shelf>
    </LaunchFrame>
  );
}
