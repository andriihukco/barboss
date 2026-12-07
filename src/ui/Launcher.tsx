import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MATCHES, SOLO, type MatchGame, type SoloGame } from '../game/games';
import { PARTY, type PartyGame } from '../game/party';
import './launcher.css';

/** One facet of a low-poly shape: a polygon in the light tone or the dark tone. */
const P = ({ d, tone }: { d: string; tone: 'l' | 'd' | 'k' | 'w' }) => <polygon points={d} className={`lp-${tone}`} />;
/** A low-poly disc: eight sides, lit from the top left. */
function Disc({ x, y, r, light = 'l', dark = 'd' }: { x: number; y: number; r: number; light?: 'l' | 'w'; dark?: 'd' | 'k' }) {
  const k = r * 0.414, pts = [[-k, -r], [k, -r], [r, -k], [r, k], [k, r], [-k, r], [-r, k], [-r, -k]].map(([a, b]) => `${x + a},${y + b}`);
  return <g><polygon points={pts.join(' ')} className={`lp-${dark}`} /><polygon points={[pts[7], pts[0], pts[1], pts[2], `${x},${y}`].join(' ')} className={`lp-${light}`} /><polygon points={[pts[6], pts[7], `${x},${y}`].join(' ')} className={`lp-${light}`} opacity=".55" /></g>;
}

const ICONS: Record<Key, ReactNode> = {
  dice: <><P d="10,22 40,12 56,30 26,40" tone="w" /><P d="10,22 26,40 28,60 12,42" tone="d" /><P d="26,40 56,30 56,50 28,60" tone="l" /><circle cx="33" cy="26" r="3" className="lp-k" /><P d="52,20 78,12 90,30 64,38" tone="w" /><P d="52,20 64,38 64,58 52,40" tone="d" /><P d="64,38 90,30 90,50 64,58" tone="l" /><circle cx="66" cy="20" r="2.6" className="lp-k" /><circle cx="76" cy="30" r="2.6" className="lp-k" /></>,
  pinball: <><Disc x={30} y={22} r={11} light="w" /><P d="14,52 44,58 40,64 10,60" tone="d" /><P d="14,52 44,58 40,50" tone="l" /><P d="84,52 54,58 58,64 88,60" tone="d" /><P d="84,52 54,58 58,50" tone="l" /><P d="64,10 78,10 85,22 78,34 64,34 57,22" tone="k" /><P d="64,10 78,10 71,22" tone="l" /></>,
  catch: <><P d="48,6 50,8 40,34 38,32" tone="k" /><P d="48,6 50,8 62,32 60,30" tone="k" /><P d="48,6 66,4 60,16" tone="l" /><Disc x={32} y={44} r={15} /><Disc x={64} y={42} r={15} /></>,
  snake: <><P d="8,40 30,40 30,52 8,52" tone="d" /><P d="8,40 30,40 19,46" tone="l" /><P d="30,28 52,28 52,52 30,52 30,40 30,28" tone="d" /><P d="30,28 52,28 41,40" tone="l" /><P d="52,16 74,16 74,40 52,40" tone="d" /><P d="52,16 74,16 63,28" tone="l" /><P d="74,16 92,28 74,40" tone="k" /><circle cx="76" cy="24" r="2.4" className="lp-w" /></>,
  ttt: <><P d="10,10 22,10 50,54 38,54" tone="d" /><P d="10,10 22,10 36,32" tone="l" /><P d="38,10 50,10 22,54 10,54" tone="k" /><P d="38,10 50,10 36,32" tone="l" /><Disc x={72} y={32} r={19} light="w" dark="k" /><Disc x={72} y={32} r={9} light="l" dark="d" /></>,
  four: <><P d="8,8 88,8 88,58 8,58" tone="k" /><Disc x={24} y={22} r={9} /><Disc x={48} y={22} r={9} light="w" dark="d" /><Disc x={72} y={22} r={9} /><Disc x={24} y={44} r={9} light="w" dark="d" /><Disc x={48} y={44} r={9} /><Disc x={72} y={44} r={9} light="w" dark="d" /></>,
  pool: <><P d="6,56 70,12 74,17 10,60" tone="d" /><P d="6,56 70,12 66,10" tone="l" /><Disc x={74} y={32} r={8} light="w" dark="k" /><Disc x={86} y={26} r={8} /><Disc x={86} y={40} r={8} light="w" dark="d" /></>,
  hockey: <><P d="14,44 40,36 52,46 26,56" tone="d" /><P d="14,44 40,36 52,46" tone="l" /><Disc x={32} y={26} r={14} /><Disc x={72} y={30} r={11} light="w" dark="k" /></>,
  durak: <><P d="20,14 44,8 52,52 28,58" tone="w" /><P d="20,14 44,8 36,30" tone="l" /><P d="44,12 68,10 70,54 46,56" tone="k" /><P d="44,12 68,10 58,30" tone="d" /><P d="62,16 84,22 74,62 52,56" tone="w" /><P d="62,16 84,22 70,36" tone="l" /></>,
  words: <><P d="8,14 56,10 60,42 30,44 18,54 20,44 12,44" tone="w" /><P d="8,14 56,10 34,26" tone="l" /><P d="44,24 90,26 88,52 76,52 80,60 66,52 46,52" tone="k" /><P d="44,24 90,26 68,36" tone="d" /></>,
  phone: <><P d="10,10 56,10 56,56 10,56" tone="w" /><P d="10,10 56,10 33,30" tone="l" /><P d="18,44 30,24 42,40" tone="d" /><P d="56,48 82,14 90,20 64,54" tone="k" /><P d="56,48 64,54 54,58" tone="d" /><P d="82,14 90,20 86,10" tone="l" /></>,
};
type Key = SoloGame | MatchGame | PartyGame | 'dice';
/** At a bar table only the games that are played at a table: no machines, no billiards or air hockey, which have tables of their own. */
const AT_TABLE: MatchGame[] = ['ttt', 'four'];
const PARTY_COLORS: Record<PartyGame, [string, string]> = { durak: ['#b3123d', '#7d0b2a'], words: ['#2f5f86', '#1f4262'], phone: ['#a0673a', '#6e4424'] };
const SOLO_COLORS: Record<SoloGame, [string, string]> = { pinball: ['#e0a52f', '#b97c14'], catch: ['#e0425f', '#a81f3c'], snake: ['#58a85a', '#367a3a'] };
const MATCH_COLORS: Record<MatchGame, [string, string]> = { ttt: ['#5c8fc4', '#3b6794'], four: ['#e0a52f', '#b97c14'], pool: ['#3f9a6c', '#276c48'], hockey: ['#8a6fc0', '#604a98'] };

function Tile({ id, title, note, tone, busy, locked, onGo }: { id: Key; title: string; note: string; tone: [string, string]; busy: boolean; locked: boolean; onGo: () => void }) {
  return (
    <button className="tile" data-game={id} data-busy={busy} aria-busy={busy} disabled={locked && !busy} style={{ '--a': tone[0], '--b': tone[1] } as React.CSSProperties} onClick={onGo}>
      <svg viewBox="0 0 96 64" aria-hidden className="tile-art">{ICONS[id]}</svg>
      <b className="tile-name">{title}</b>
      <span className="tile-note">{busy ? 'Запускаю…' : note}</span>
    </button>
  );
}

/** The start screen of the games, as a full-screen launcher: every game is a low-poly tile. Arrows move between tiles, Enter starts one. A games machine offers every game; a bar table only its own. */
export function Launcher({ onSolo, onTable, onParty, onDice, onClose, starting = null, note, at = 'machine' }: { onSolo: (g: SoloGame) => void; onTable: (g: MatchGame) => void; /** Games for a company at one table. */ onParty?: (g: PartyGame) => void; /** Dice against the bar, offered at a table. */ onDice?: () => void; onClose: () => void; /** The game that is starting (its tile waits and the others are held). */ starting?: Key | null; /** A message when something went wrong, shown above the tiles. */ note?: string; /** A games machine shows every game; a bar table only the games played at a table. */ at?: 'machine' | 'table' }) {
  const [go, setGo] = useState<Key | null>(starting), root = useRef<HTMLElement>(null), table = at === 'table';
  const solo = table ? [] : Object.keys(SOLO) as SoloGame[], matches = table ? AT_TABLE : Object.keys(MATCHES) as MatchGame[], party = Object.keys(PARTY) as PartyGame[];
  useEffect(() => { setGo(starting); }, [starting]);
  useEffect(() => { root.current?.querySelector<HTMLButtonElement>('.tile')?.focus(); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key as 'ArrowRight'];
      if (!step) return;
      const tiles = [...(root.current?.querySelectorAll<HTMLButtonElement>('.tile:not(:disabled)') ?? [])], at = tiles.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault(); tiles[Math.max(0, Math.min(tiles.length - 1, at + step))]?.focus();
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <section ref={root} className="launch" role="dialog" aria-modal="true" aria-label="Вибір гри">
      <header className="launch-top">
        <button className="hud-key" aria-label="Закрити" onClick={onClose}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
        <h2 className="launch-logo"><small>BARBOSS</small>ОБЕРІТЬ ГРУ</h2>
      </header>
      <div className="launch-body">
        {note && <p role="alert" className="launch-note">{note}</p>}
        {solo.length > 0 && <><h3 className="launch-h">Самому, за рекорд</h3>
        <div className="launch-grid">{solo.map((g) => <Tile key={g} id={g} title={SOLO[g].title} note={`Приз за ${SOLO[g].goal.toLocaleString('uk-UA')}`} tone={SOLO_COLORS[g]} busy={go === g} locked={!!go} onGo={() => { setGo(g); onSolo(g); }} />)}</div></>}
        <h3 className="launch-h">З суперником</h3>
        <div className="launch-grid">{matches.map((g) => <Tile key={g} id={g} title={MATCHES[g].title} note="Комп’ютер, гість чи друг" tone={MATCH_COLORS[g]} busy={go === g} locked={!!go} onGo={() => { setGo(g); onTable(g); }} />)}
          {table && onDice && <Tile id="dice" title="Кості" note="Ставка проти бару" tone={['#6b5a4a', '#4a3d31']} busy={go === 'dice'} locked={!!go} onGo={() => { setGo('dice'); onDice(); }} />}</div>
        {onParty && <><h3 className="launch-h">Компанією</h3>
        <div className="launch-grid">{party.map((g) => <Tile key={g} id={g} title={PARTY[g].title} note={`${PARTY[g].min}–${PARTY[g].max} гравців`} tone={PARTY_COLORS[g]} busy={go === g} locked={!!go} onGo={() => { setGo(g); onParty(g); }} />)}</div></>}
      </div>
    </section>
  );
}
