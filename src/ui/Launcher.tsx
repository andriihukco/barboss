import { lazy, Suspense, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { BOARD_GAMES, isBoard, MATCHES, SOLO, type MatchGame, type SoloGame } from '../game/games';
import { PARTY, type PartyGame } from '../game/party';
import { PUZZLES, type PuzzleGame } from '../game/puzzles';
import type { DuelGame } from '../net/hall';
import './launcher.css';

/** The boards of the games and their rules arrive when the launcher is first opened. */
const Preview = lazy(() => import('./Preview'));
type Key = SoloGame | MatchGame | PartyGame | PuzzleGame | DuelGame;
/** At a bar table only the games that are played at a table: no machines, no billiards or air hockey, which have tables of their own. */
const AT_TABLE: MatchGame[] = [...BOARD_GAMES, 'ttt', 'four', 'dice'];
const PUZZLE_COLORS: Record<PuzzleGame, [string, string]> = { daily: ['#3f7d5a', '#2a563e'], sudoku: ['#35618e', '#234263'], mines: ['#5b5b68', '#3b3b45'], merge: ['#c47a1e', '#8a5412'], nono: ['#7a4a8f', '#533161'], fifteen: ['#a04a3a', '#6e3127'], anagram: ['#2d7d86', '#1e555c'], sprint: ['#8f2f5e', '#621f40'] };
const PARTY_COLORS: Record<PartyGame, [string, string]> = { durak: ['#b3123d', '#7d0b2a'], words: ['#2f5f86', '#1f4262'], phone: ['#a0673a', '#6e4424'], codes: ['#7a2f52', '#521e37'], quiz: ['#2f4f9a', '#1f356a'], cities: ['#2f7a63', '#1f5243'], spy: ['#44444f', '#2a2a33'], hang: ['#8a5a2b', '#5e3c1c'], who: ['#6b3fa0', '#48296d'], jest: ['#b3541e', '#7a3812'], bluff: ['#8f1d2f', '#601320'], shed: ['#1f6f8b', '#134a5e'] };
const SOLO_COLORS: Record<SoloGame, [string, string]> = { pinball: ['#e0a52f', '#b97c14'], catch: ['#e0425f', '#a81f3c'], snake: ['#58a85a', '#367a3a'] };
export const MATCH_COLORS: Record<MatchGame, [string, string]> = { chess: ['#7a5638', '#553a24'], checkers: ['#9a4f3a', '#6c3426'], reversi: ['#2f7d58', '#1f563c'], gomoku: ['#a87b3c', '#7a5726'], sea: ['#2f6f96', '#1f4a68'], kalah: ['#8a5a32', '#613d20'], hex: ['#7a4a86', '#55325e'], ttt: ['#5c8fc4', '#3b6794'], four: ['#e0a52f', '#b97c14'], pool: ['#3f9a6c', '#276c48'], hockey: ['#8a6fc0', '#604a98'], dice: ['#6b5a4a', '#4a3d31'] };

/** The games for two, in shelves: boards first, then skill and luck. */
export const MATCH_SHELVES = [['Дошки на двох', 'chess checkers reversi gomoku sea kalah hex ttt four', true], ['Спритність і удача на двох', 'pool hockey dice', false]] as const;
export const DUEL_COLORS: Record<DuelGame, [string, string]> = { rps: ['#6a4a8f', '#46305f'], arm: ['#a4472f', '#722f20'], quick: ['#c47a1e', '#8a5412'] };

export function Tile({ id, title, note, tone, busy, locked, mark, onGo }: { id: Key; title: string; note: string; tone: [string, string]; busy: boolean; locked: boolean; mark?: boolean; onGo: () => void }) {
  return (
    <button className="tile" data-game={id} data-busy={busy} data-first={mark} aria-busy={busy} disabled={locked && !busy} style={{ '--a': tone[0], '--b': tone[1] } as React.CSSProperties} onClick={onGo}>
      {mark && <em className="tile-mark">Цей автомат</em>}
      <span className="tile-art"><Suspense fallback={<span className="shot" aria-hidden />}><Preview game={id} /></Suspense></span>
      <b className="tile-name">{title}</b>
      <span className="tile-note">{busy ? 'Запускаю…' : note}</span>
    </button>
  );
}

/** The full-screen frame of everything before a game: the way back top left (where the games have it), a name, a scrolling body and a bar at the bottom. */
export function LaunchFrame({ title, kicker = 'BARBOSS', label = title, back = 'Закрити', onClose, root, foot, fit, children }: { title: string; kicker?: string; label?: string; back?: string; onClose: () => void; root?: Ref<HTMLElement>; foot?: ReactNode; /** The body is exactly the screen and scrolls inside itself. */ fit?: boolean; children: ReactNode }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onClose]);
  return (
    <section ref={root} className="launch" role="dialog" aria-modal="true" aria-label={label}>
      <header className="launch-top">
        <button className="hud-key" aria-label={back} onClick={onClose}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
        <h2 className="launch-logo"><small>{kicker}</small>{title}</h2>
      </header>
      <div className="launch-body" data-fit={fit}>{children}</div>
      {foot && <footer className="launch-foot">{foot}</footer>}
    </section>
  );
}

export function Shelf({ title, count, note, children }: { title: string; count: string; note: string; children: ReactNode }) {
  return (
    <section className="launch-shelf" aria-label={title}>
      <h3 className="launch-h">{title}<span>{count}</span></h3>
      <p className="launch-sub">{note}</p>
      <div className="launch-grid">{children}</div>
    </section>
  );
}

/** Arrows move between tiles as they lie on the screen, whatever the number of columns. */
function neighbour(tiles: HTMLElement[], at: number, key: string): number {
  if (key === 'ArrowRight' || key === 'ArrowLeft') return Math.max(0, Math.min(tiles.length - 1, at + (key === 'ArrowRight' ? 1 : -1)));
  const down = key === 'ArrowDown', from = tiles[at]?.getBoundingClientRect();
  if (!from) return 0;
  const boxes = tiles.map((t, i) => ({ i, r: t.getBoundingClientRect() })).filter(({ r }) => (down ? r.top > from.top + 4 : r.top < from.top - 4));
  boxes.sort((a, b) => Math.abs(a.r.top - from.top) - Math.abs(b.r.top - from.top) || Math.abs(a.r.left - from.left) - Math.abs(b.r.left - from.left));
  return boxes[0]?.i ?? at;
}

/** The start screen of the games, as a full-screen launcher: every game is a low-poly tile. Arrows move between tiles, Enter starts one. A games machine offers every game; a bar table only its own. */
export function Launcher({ onSolo, onTable, onParty, onPuzzle, onClose, starting = null, note, at = 'machine', first }: { onSolo: (g: SoloGame) => void; onTable: (g: MatchGame) => void; /** Games for a company at one table. */ onParty?: (g: PartyGame) => void; /** Puzzles solved alone. */ onPuzzle?: (g: PuzzleGame) => void; onClose: () => void; /** The game that is starting (its tile waits and the others are held). */ starting?: Key | null; /** A message when something went wrong, shown above the tiles. */ note?: string; /** A games machine shows every game; a bar table only the games played at a table. */ at?: 'machine' | 'table'; /** The game of the machine the player walked up to: it has the focus. */ first?: SoloGame }) {
  const [go, setGo] = useState<Key | null>(starting), root = useRef<HTMLElement>(null), table = at === 'table';
  const solo = table ? [] : Object.keys(SOLO) as SoloGame[], matches = table ? AT_TABLE : Object.keys(MATCHES) as MatchGame[], party = Object.keys(PARTY) as PartyGame[];
  useEffect(() => { setGo(starting); }, [starting]);
  useEffect(() => { root.current?.querySelector<HTMLButtonElement>(first ? `.tile[data-game="${first}"]` : '.tile')?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!e.key.startsWith('Arrow')) return;
      const tiles = [...(root.current?.querySelectorAll<HTMLButtonElement>('.tile:not(:disabled)') ?? [])];
      e.preventDefault(); tiles[neighbour(tiles, tiles.indexOf(document.activeElement as HTMLButtonElement), e.key)]?.focus();
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  return (
    <LaunchFrame root={root} title="ОБЕРІТЬ ГРУ" label="Вибір гри" onClose={onClose}>
      {note && <p role="alert" className="launch-note">{note}</p>}
      {solo.length > 0 && <Shelf title="Самому, за рекорд" count="1 гравець" note="Побийте рекорд і потрапте в таблицю">
        {solo.map((g) => <Tile key={g} id={g} mark={first === g} title={SOLO[g].title} note={`Ціль ${SOLO[g].goal.toLocaleString('uk-UA')}`} tone={SOLO_COLORS[g]} busy={go === g} locked={!!go} onGo={() => { setGo(g); onSolo(g); }} />)}
      </Shelf>}
      {onPuzzle && !table && <Shelf title="Головоломки, за рекорд" count="1 гравець" note="Розв’яжіть і потрапте в таблицю">
        {(Object.keys(PUZZLES) as PuzzleGame[]).map((g) => <Tile key={g} id={g} title={PUZZLES[g].title} note={`Мета: ${PUZZLES[g].goal}`} tone={PUZZLE_COLORS[g]} busy={go === g} locked={!!go} onGo={() => { setGo(g); onPuzzle(g); }} />)}
      </Shelf>}
      {MATCH_SHELVES.map(([title, list, boards]) => {
        const here = (list.split(' ') as MatchGame[]).filter((g) => matches.includes(g));
        return here.length > 0 && <Shelf key={title} title={title} count="2 гравці" note={boards ? 'Гра з людиною. Налаштування обираються перед грою' : table ? 'У костях проти бару грають на ставку' : 'Гра з людиною'}>
          {here.map((g) => <Tile key={g} id={g} title={MATCHES[g].title} note={isBoard(g) ? 'Є налаштування' : 'Гра з людиною'} tone={MATCH_COLORS[g]} busy={go === g} locked={!!go} onGo={() => { setGo(g); onTable(g); }} />)}
        </Shelf>;
      })}
      {onParty && ([['Команда на команду', true], ['Компанією, кожен за себе', false]] as const).map(([title, teams]) => <Shelf key={title} title={title} count={`${Math.min(...party.filter((g) => PARTY[g].teams === teams).map((g) => PARTY[g].min))}–${Math.max(...party.filter((g) => PARTY[g].teams === teams).map((g) => PARTY[g].max))} гравців`} note={teams ? 'Зберіть стіл із залу або покличте друзів посиланням' : 'Правила й час обирає той, хто створив стіл'}>
        {party.filter((g) => PARTY[g].teams === teams).map((g) => { const p = PARTY[g]; return <Tile key={g} id={g} title={p.title} note={`${p.min}–${p.max} гравців · ${p.teams ? 'команди' : 'кожен за себе'}`} tone={PARTY_COLORS[g]} busy={go === g} locked={!!go} onGo={() => { setGo(g); onParty(g); }} />; })}
      </Shelf>)}
    </LaunchFrame>
  );
}
