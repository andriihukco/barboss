import { lazy, Suspense, useContext, useEffect, useState } from 'react';
import { PARTY } from '../game/party';
import type { Screen } from '../game/company/screen';
import type { Appearance } from '../models/look';
import { saveTableCard, tableUrl } from '../net/invite';
import { drawGameCard } from './inviteArt';
import type { Call, PartyState, Why } from '../net/party';
import { Durak, durakSeat, type DurakView } from './Durak';
import { GameContext } from './gameLink';
import { Seat, Seats, type SeatInfo } from './Seat';
import { GameScreen } from './GameScreen';
import { named } from './named';
import { Reel, Telephone, type TelephoneView } from './Telephone';
import { TEAM, Words, type WordsView } from './Words';
import './party.css';

// The screen of the newer company games arrives when one of them is first played.
const Company = lazy(() => import('./Company'));

const NO: Record<Why, string> = { busy: 'Ви вже в іншій грі. Вийдіть із неї, щоб сісти сюди', gone: 'Цього столу вже немає', playing: 'За цим столом уже грають', full: 'Місць немає', few: 'Замало гравців', teams: 'У кожній команді має бути щонайменше двоє' };

export interface PartyActions { onOpen: () => void; onSit: (id: string) => void; onRefresh: () => void; onTeam: (t: number) => void; onSet: (id: string, value: string) => void; onMix: () => void; onStart: () => void; onAgain: () => void; onMove: (m: object) => void; onClose: () => void }

/** A game for a company: choose or open a table, gather people, play, see who won. */
/** `look` and `nick` are the player's own: a host's game link is shown in messengers with their hero. */
export function Party({ state: s, look, nick = '', ...a }: { state: PartyState; look?: Appearance; nick?: string } & PartyActions) {
  const me = s.me, info = PARTY[s.game], t = s.table, host = t?.host === me, names = t?.seats.map((x) => x.name) ?? [];
  const title = t && t.phase !== 'lobby' ? info.title : `${info.title}: стіл`;
  const link = useContext(GameContext), others = t?.people.filter((p) => p.id !== me) ?? [];
  /** Name, face and «Ви» for anybody at this table; the looks are known only for people in this hall. */
  const face = (id: string, name: string): SeatInfo => (id === me ? { name, role: 'me', look: look ?? link?.me.look } : { name, look: link?.person(id, name).look });
  const inPlay = t?.phase === 'play' && !!s.view;
  return (
    <GameScreen title={title} onClose={a.onClose} voice={others} seats={inPlay && <Seats>{t.seats.map((x, i) => <Seat key={x.id} {...face(x.id, x.name)} host={x.id === t.host} {...playing(s.game, s.view!, i)} />)}</Seats>}>
      <div className="party" data-phase={t?.phase ?? 'pick'}>
        {s.no && <p className="party-no" role="alert">{NO[s.no]}</p>}
        {s.phase === 'pick' && <Pick s={s} {...a} />}
        {t?.phase === 'lobby' && <Lobby s={s} me={me} host={host} nick={nick} look={look} face={face} {...a} />}
        {t?.phase === 'play' && s.view && (s.game === 'durak' ? <Durak others={false} v={s.view as unknown as DurakView} seat={s.seat} names={names} sending={s.sending} onMove={a.onMove} />
          : s.game === 'words' ? <Words v={s.view as unknown as WordsView} seat={s.seat} names={names} sending={s.sending} onMove={a.onMove} />
            : s.game === 'phone' ? <Telephone v={s.view as unknown as TelephoneView} seat={s.seat} names={names} sending={s.sending} onMove={a.onMove} />
              : <Suspense fallback={<p className="game-note" role="status">Роздаємо</p>}><Company v={s.view as unknown as Screen} seat={s.seat} names={names} sending={s.sending} onMove={a.onMove} /></Suspense>)}
        {t?.phase === 'play' && !s.view && <p className="game-note" role="status">Роздаємо</p>}
        {t?.phase === 'end' && <End s={s} me={me} onAgain={a.onAgain} onClose={a.onClose} />}
      </div>
    </GameScreen>
  );
}

/** What a card says during the game: whose turn, the clock, the team, who left. */
function playing(game: PartyState['game'], view: Record<string, unknown>, seat: number): Partial<SeatInfo> {
  if (game === 'durak') return durakSeat(view as unknown as DurakView, seat);
  if (game === 'words') {
    const v = view as unknown as WordsView, turn = seat === v.explainer && v.phase !== 'over' && !v.gone[seat];
    return { gone: v.gone[seat], team: { id: v.teams[seat], name: TEAM[v.teams[seat]] }, turn, turnWord: 'Пояснює', seconds: turn ? v.left : undefined, note: v.gone[seat] ? 'Вийшов' : !turn && v.teams[seat] === v.team && v.phase !== 'over' ? 'Вгадує' : undefined };
  }
  if (game === 'phone') return (view as unknown as TelephoneView).gone[seat] ? { gone: true, note: 'Вийшов' } : {};
  const v = view as unknown as Screen, turn = v.turn === seat && !v.over && !v.gone[seat];
  return {
    gone: v.gone[seat], turn, seconds: turn ? v.left : undefined,
    team: v.teams ? { id: v.teams[seat], name: TEAM[v.teams[seat]] } : undefined,
    note: v.gone[seat] ? 'Вийшов' : v.score ? `${game === 'bluff' || game === 'shed' ? 'Карт' : 'Очок'}: ${v.score[seat]}` : undefined,
  };
}

function Pick({ s, onOpen, onSit, onRefresh }: { s: PartyState } & Pick<PartyActions, 'onOpen' | 'onSit' | 'onRefresh'>) {
  const info = PARTY[s.game];
  return (
    <div className="party-pick">
      <p className="text-sm">{info.help}. Гравців: від {info.min} до {info.max}.</p>
      <div className="flex items-center justify-between"><h3 className="font-black">Столи в цьому залі</h3><button className="btn btn-ghost !min-h-[44px] !px-3" onClick={onRefresh} disabled={!s.list}>Оновити</button></div>
      {!s.list ? <p role="status" aria-busy>Шукаю столи</p>
        : !s.list.length ? <p>Ще ніхто не збирає. Створіть стіл, і зал отримає запрошення.</p>
          : <ul className="party-list">{s.list.map((x) => <li key={x.id}><span><b>{x.host}</b><small>{x.n} з {x.max}</small></span><button className="btn btn-ghost" disabled={x.n >= x.max} onClick={() => onSit(x.id)}>{x.n >= x.max ? 'Місць немає' : 'Сісти'}</button></li>)}</ul>}
      <button className="btn btn-primary party-main" onClick={onOpen}>Створити стіл</button>
    </div>
  );
}

function Lobby({ s, me, host, nick, look, face, onTeam, onMix, onStart, onSet }: { s: PartyState; me: string; host: boolean; nick: string; look?: Appearance; face: (id: string, name: string) => SeatInfo } & Pick<PartyActions, 'onTeam' | 'onMix' | 'onStart' | 'onSet'>) {
  const t = s.table!, info = PARTY[t.game], n = t.people.length, need = Math.max(0, info.min - n);
  const counts = [0, 1].map((k) => t.people.filter((p) => p.team === k).length), teamsOk = !info.teams || Math.min(...counts) >= 2;
  const hostName = t.people.find((p) => p.id === t.host)?.name ?? 'Господар';
  const row = (p: (typeof t.people)[number]) => <Seat key={p.id} {...face(p.id, p.name)} host={p.id === t.host} />;
  return (
    <div className="party-lobby">
      <div className="party-who">
      {info.teams ? <div className="party-teams">{[0, 1].map((k) => (
        <section key={k} data-team={k} aria-label={`Команда ${TEAM[k]}`}>
          <h3>{TEAM[k]} <small>{counts[k]}</small></h3>
          <ul>{t.people.filter((p) => p.team === k).map(row)}</ul>
          {t.people.find((p) => p.id === me)?.team !== k && <button className="btn btn-ghost w-full" onClick={() => onTeam(k)}>Перейти сюди</button>}
        </section>))}</div>
        : <ul className="party-people" aria-label="За столом">{t.people.map(row)}</ul>}
      </div>
      <div className="party-side">
      <p className="text-sm" role="status">{n} з {info.max}. {need ? `Потрібно ще ${need}` : !teamsOk ? 'У кожній команді має бути двоє' : host ? 'Можна починати' : `Почне ${hostName}`}</p>
      {info.settings && <div className="party-settings">{info.settings.map((o) => {
        const now = t.opts?.[o.id] ?? o.values[0][0];
        // Everybody sees what was chosen; only the host can change it.
        return host ? <fieldset key={o.id} className="setting"><legend>{o.title}</legend><div role="radiogroup" aria-label={o.title}>{o.values.map(([v, label]) => <button key={v} type="button" role="radio" aria-checked={v === now} onClick={() => onSet(o.id, v)}>{label}</button>)}</div></fieldset>
          : <p key={o.id} className="text-sm">{o.title}: <b>{o.values.find(([v]) => v === now)?.[1]}</b></p>;
      })}</div>}
      <ShareLink code={t.code} title={info.title} players={`${info.min}–${info.max} гравців`} nick={nick} look={host ? look : undefined} />
      {host && info.teams && n > 2 && <button className="btn btn-ghost w-full" onClick={onMix}>Перемішати команди</button>}
      {host ? <button className="btn btn-primary party-main" disabled={!!need || !teamsOk} onClick={onStart}>{need ? `Чекаємо ще ${need}` : 'Почати'}</button>
        : <p className="party-main party-wait">Чекаємо, поки {hostName} почне</p>}
      </div>
    </div>
  );
}

function End({ s, me, onAgain, onClose }: { s: PartyState; me: string; onAgain: () => void; onClose: () => void }) {
  const t = s.table!, r = t.result, won = !!r?.winners.includes(me), prize = r?.prize[me] ?? 0, name = (id: string) => t.seats.find((x) => x.id === id)?.name ?? 'Гість';
  const v = s.view as Record<string, unknown> | null, loser = t.game === 'durak' && typeof v?.loser === 'number' ? t.seats[v.loser as number]?.name : null;
  const head = t.game === 'phone' ? 'Гру завершено' : !r ? 'Рахуємо' : won ? 'Ви виграли' : r.winners.length ? `Виграли: ${r.winners.map(name).join(', ')}` : 'Без переможця';
  return (
    <div className="party-end panel" role="status">
      <h3 className="text-2xl font-black">{head}</h3>
      {loser && <p className="font-bold">Дурень: {loser}</p>}
      {v && typeof v.outro === 'string' && <p className="font-bold">{named(v.outro, t.seats.map((x) => x.name))}</p>}
      {v && Array.isArray(v.teamScore) && <p className="font-bold">{TEAM[0]} {Number(v.teamScore[0])} : {Number(v.teamScore[1])} {TEAM[1]}</p>}
      {t.game === 'words' && v && <p className="font-bold">{TEAM[0]} {(v.score as number[])[0]} : {(v.score as number[])[1]} {TEAM[1]}</p>}
      {prize > 0 && <p className="text-xl font-black">+{prize} ₴</p>}
      {t.game === 'phone' && <div className="mt-3"><Reel chains={s.reel} names={t.seats.map((x) => x.name)} /></div>}
      <div className="mt-3 grid grid-cols-2 gap-2"><button className="btn btn-primary" onClick={onAgain}>Ще раз</button><button className="btn btn-ghost" onClick={onClose}>Вийти</button></div>
    </div>
  );
}

/** The table's link for friends outside the hall. */
function ShareLink({ code, title, players, nick, look }: { code: string; title: string; players: string; nick: string; look?: Appearance }) {
  const url = tableUrl(code), [done, setDone] = useState(false);
  // Only the host's card is kept: the server refuses the others.
  useEffect(() => { if (look) void drawGameCard({ nick: nick || look.name, look, title, players, table: true }).then((png) => png && saveTableCard(code, png)); }, [code, !!look]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!done) return; const k = setTimeout(() => setDone(false), 2000); return () => clearTimeout(k); }, [done]);
  const share = () => { if (navigator.share) void navigator.share({ title: 'BarBoss', text: `Зіграємо в «${title}» у BarBoss?`, url }).catch(() => undefined); else void navigator.clipboard.writeText(url).then(() => setDone(true), () => undefined); };
  return <button className="btn btn-ghost w-full" onClick={share}>{done ? 'Посилання скопійовано' : 'Покликати друга за посиланням'}</button>;
}

/** Somebody in the hall is gathering a table. It does not cover the bar and goes away by itself. */
export function TableCall({ call, onYes, onNo }: { call: Call; onYes: () => void; onNo: () => void }) {
  useEffect(() => { const t = setTimeout(onNo, 20000); return () => clearTimeout(t); }, [call]); // eslint-disable-line
  return (
    <div role="alertdialog" aria-label="Запрошення до столу" className="panel absolute left-1/2 top-20 z-40 w-[min(360px,94vw)] -translate-x-1/2 p-4 text-center">
      <p className="mb-3 font-bold">{call.name} збирає стіл: {PARTY[call.game].title}</p>
      <div className="grid grid-cols-2 gap-2"><button className="btn btn-primary" onClick={onYes}>Сісти</button><button className="btn btn-ghost" onClick={onNo}>Не зараз</button></div>
    </div>
  );
}
