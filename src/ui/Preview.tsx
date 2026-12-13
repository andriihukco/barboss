/** The picture on a launcher tile: the game's own board in a fixed position, with nothing to press. Loaded when the launcher opens. */
import { useEffect, useRef, useState } from 'react';
import { MACHINES } from '../game/arcade';
import { botMove, RULES } from '../game/board';
import type { Base } from '../game/board/types';
import { emptyFour, drop } from '../game/boards';
import { isBoard, isSolo, settingsOf, type BoardGame, type MatchGame, type SoloGame } from '../game/games';
import type { PartyGame } from '../game/party';
import type { DuelGame } from '../net/hall';
import type { PuzzleGame } from '../game/puzzles';
import { BoardPlay } from './BoardPlay';
import { Four, TicTacToe } from './Boards';
import { Card } from './Durak';
import { hockeyStill } from './Hockey';
import { poolStill } from './Pool';
import './company.css';

export type PreviewGame = SoloGame | MatchGame | PartyGame | PuzzleGame | DuelGame;

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** A few moves into a game, always the same ones. */
const MOVES: Record<BoardGame, number> = { chess: 7, checkers: 5, reversi: 12, gomoku: 14, sea: 30, kalah: 3, hex: 18 };
const made = new Map<BoardGame, Base>();
function position(game: BoardGame): Base {
  let s = made.get(game);
  if (s) return s;
  const r = seeded(21), rules = RULES[game];
  s = rules.start(settingsOf(game, {}), r, 0);
  if (s.setup) s = rules.timeout!(s);
  for (let i = 0; i < MOVES[game]; i++) { const m = botMove(game, s, 0, r); if (m) s = rules.play(s, s.turn, m, r) ?? s; }
  made.set(game, s);
  return s;
}

/** One frame painted on a canvas that fills the tile. */
function Frame({ w, h, paint }: { w: number; h: number; paint: (c: CanvasRenderingContext2D, k: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, c = el.getContext('2d');
    if (!c) return;
    const k = Math.min(2, devicePixelRatio || 1) * 220 / Math.max(w, h);
    el.width = Math.round(w * k); el.height = Math.round(h * k);
    c.setTransform(k, 0, 0, k, 0, 0); paint(c, k);
  }, [w, h, paint]);
  return <canvas ref={ref} className="shot-canvas" />;
}

function Machine({ game }: { game: SoloGame }) {
  const [m] = useState(() => {
    const m = MACHINES[game](), input = { x: 0, y: 0, pointer: null, press: false, left: false, right: false };
    for (let i = 0; i < 75; i++) m.update(1 / 30, input);
    return m;
  });
  return <Frame w={m.w} h={m.h} paint={(c) => m.draw(c)} />;
}

const PIPS: Record<number, number[]> = { 2: [0, 8], 3: [0, 4, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const Die = ({ n, red }: { n: number; red?: boolean }) => <span className="shot-die" data-red={red}>{Array.from({ length: 9 }, (_, i) => <i key={i} data-on={PIPS[n].includes(i)} />)}</span>;

const X = ['X', null, 'O', null, 'X', 'O', null, null, 'X'] as const;
const FOUR = [3, 3, 2, 4, 4, 2, 5, 3].reduce((b, col, i) => drop(b, col, i % 2 ? 2 : 1) ?? b, emptyFour());
const no = () => undefined;

/* The company games, drawn with their own pieces. Fixed words only: the real decks stay on the server. */
const Grid = ({ cols, cells }: { cols: number; cells: (string | boolean | undefined)[][] }) => <ul className="company-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>{cells.map(([text, tone, open], i) => <li key={i} data-tone={tone || undefined} data-open={open || undefined}><div>{text}</div></li>)}</ul>;
const Big = ({ label, big }: { label: string; big: string }) => <div className="shot-paper"><small>{label}</small><b>{big}</b></div>;
const Rows = ({ ask, rows, on }: { ask: string; rows: string[]; on: number }) => <div className="shot-rows"><b>{ask}</b>{rows.map((r, i) => <span key={r} data-on={i === on}>{r}</span>)}</div>;
const Hand = ({ cards }: { cards: [string, string, string][] }) => <div className="shot-felt shot-hand">{cards.map(([text, sign, tone], i) => <span key={i} data-tone={tone}><b>{text}</b>{sign}</span>)}</div>;

function Picture({ game }: { game: PreviewGame }) {
  if (isBoard(game)) return <BoardPlay game={game} state={position(game)} side={0} mine={false} still />;
  if (isSolo(game)) return <Machine game={game} />;
  switch (game) {
    case 'ttt': return <TicTacToe cells={[...X]} mine={false} onMove={no} still />;
    case 'four': return <Four discs={FOUR} mine={false} onMove={no} still />;
    case 'pool': return <Frame {...poolStill.size} paint={poolStill} />;
    case 'hockey': return <Frame {...hockeyStill.size} paint={hockeyStill} />;
    case 'dice': return <div className="shot-felt"><Die n={5} red /><Die n={6} red /><Die n={2} /><Die n={3} /></div>;
    case 'durak': return <div className="shot-felt shot-cards"><Card c={8} small /><Card c={17} small /><Card c={26} small /><Card c={35} small /></div>;
    case 'daily': return <div className="shot-mini"><Grid cols={5} cells={[['К', 'hit'], ['Е', 'miss'], ['Л', 'near'], ['И', 'miss'], ['Х', 'miss'], ['К', 'hit'], ['У', 'hit'], ['Х', 'miss'], ['О', 'near'], ['Л', 'near'], ['К', 'hit'], ['У', 'hit'], ['Л', 'hit'], ['О', 'hit'], ['Н', 'hit']]} /></div>;
    case 'sudoku': return <div className="shot-mini shot-board"><Grid cols={6} cells={['5', '', '', '8', '', '2', '', '7', '2', '', '', '9', '4', '', '', '1', '', '', '', '', '6', '', '3', '', '8', '', '', '5', '', '7', '', '3', '', '', '6', ''].map((t) => [t, t ? 'given' : undefined])} /></div>;
    case 'mines': return <div className="shot-mini shot-board"><Grid cols={6} cells={['·', '1', '', '', '', '', '·', '1', '2', '', '⚑', '', '·', '·', '1', '2', '', '', '1', '1', '·', '1', '1', '', '', '1', '·', '·', '1', '', '', '1', '·', '·', '1', ''].map((t) => [t, t && t !== '⚑' ? 'plain' : undefined])} /></div>;
    case 'merge': return <div className="shot-mini shot-board"><Grid cols={4} cells={[['2', 'plain'], [''], [''], ['4', 'plain'], [''], ['8', 'plain'], ['16', 'plain'], [''], ['4', 'plain'], ['64', 'near'], ['128', 'near'], ['8', 'plain'], ['32', 'plain'], ['256', 'near'], ['512', 'hit'], ['2', 'plain']]} /></div>;
    case 'nono': return <div className="shot-mini shot-board"><Grid cols={5} cells={'01010 11111 11111 01110 00100'.replace(/ /g, '').split('').map((v) => ['', v === '1' ? 'on' : undefined])} /></div>;
    case 'fifteen': return <div className="shot-mini shot-board"><Grid cols={4} cells={['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '', '11', '13', '14', '15', '12'].map((t) => [t, t ? undefined : 'clue'])} /></div>;
    case 'anagram': return <Big label="Літери" big="Х И Л Е К" />;
    case 'sprint': return <Big label="Скільки буде" big="17 × 6" />;
    case 'codes': return <div className="shot-mini"><Grid cols={3} cells={[['МАЯК', 'a'], ['КІТ'], ['МІСТ', 'b', true], ['ЛІС'], ['КЛЮЧ', 'trap'], ['ПАРК', 'a', true], ['РІКА', 'b'], ['СІЛЬ'], ['ДИМ']]} /></div>;
    case 'quiz': return <Rows ask="Найвища вершина України?" rows={['Петрос', 'Говерла', 'Роман-Кош']} on={1} />;
    case 'cities': return <Big label="Київ, Варшава" big="А" />;
    case 'spy': return <Big label="Ваша роль" big="ШПИГУН" />;
    case 'hang': return <Big label="Спроб: 5" big="М _ Я _" />;
    case 'who': return <div className="shot-mini"><Grid cols={2} cells={[['Колобок'], ['Мавка'], ['Пінгвін'], ['?', 'a']]} /></div>;
    case 'jest': return <Rows ask="Найгірша назва для бару" rows={['«Понеділок»', '«Тверезий лис»', '«Каса»']} on={1} />;
    case 'bluff': return <Hand cards={[['К', '♠', 'black'], ['К', '♥', 'red'], ['9', '♣', 'black'], ['Т', '♦', 'red']]} />;
    case 'shed': return <Hand cards={[['7', '●', 'fred'], ['+2', '▲', 'yellow'], ['Назад', '■', 'green'], ['3', '◆', 'blue']]} />;
    case 'rps': return <Rows ask="Ваш знак" rows={['Камінь', 'Папір', 'Ножиці']} on={1} />;
    case 'arm': return <Big label="Хто більше натисне" big="×24" />;
    case 'quick': return <Big label="Швидка рука" big="ЗАРАЗ" />;
    case 'words': return <div className="shot-paper"><small>Поясніть слово</small><b>МАЯК</b></div>;
    case 'phone': return <div className="shot-paper"><svg viewBox="0 0 90 56" fill="none" stroke="#2a1712" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 46h66M24 46V26l16-13 16 13v20M36 46V34h9v12" /><circle cx="72" cy="14" r="6" /></svg></div>;
  }
}

/** The picture is decoration: the tile's name says which game it is. */
export function Preview({ game }: { game: PreviewGame }) {
  return <div className="shot" aria-hidden inert data-shot={game}><Picture game={game} /></div>;
}
export default Preview;
