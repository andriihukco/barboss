import { useCallback, useEffect, useMemo, useState } from 'react';
import { ROOM_GRID, layoutProblems, type FloorLayout } from '../game/floor-layout';
import { DEFAULT_INTERIOR_CONFIG, type FloorStyle } from '../game/interior-style';
import { ROOM_BANNED, ROOM_NAME, ROOM_PROPS, STARTER, sanitizeRoom, type RoomKind } from '../game/room';
import { rpc } from '../net/api';
import { color } from './tokens';
import { FloorEditor } from './FloorEditor';
import { GameScreen } from './GameScreen';

/** What the server tells the owner about their room. `token` comes once, when the room is made or its access changed. */
export interface MyRoomData { id: string; name: string; kind: RoomKind; layout: FloorLayout; style: FloorStyle; private: boolean; token?: string }
const MESSAGES: Record<string, string> = {
  room_limit: 'У вас уже є кімната', bad_room: 'Назва від 2 до 28 літер, без грубих слів', bad_prop: 'Цей предмет лише для бару', too_many_props: `Не більше ${ROOM_PROPS} предметів`,
  blocked_room: 'Туди, куди не можна дійти, стоїть стіна чи меблі', bad_interior_settings: 'Креслення чи кольори не підійшли', too_fast: 'Занадто швидко. Спробуйте за хвилину', offline: 'Немає зв’язку із сервером',
};
const say = (e: unknown) => MESSAGES[(e as Error)?.message] ?? 'Не вдалося. Спробуйте ще раз';
const allowed = (model: string) => !ROOM_BANNED.has(model);
const link = (room: MyRoomData, token: string | undefined) => `${location.origin}/#room=${room.id}${token ? `:${token}` : ''}`;

/**
 * «Моя кімната»: every player may have one room of their own, drawn with the same editor the admin uses for the upper floor.
 * Brief: a player makes a place that is theirs (name, public or private), furnishes it, saves, goes in, and invites friends with a link.
 * One primary action at a time: "Створити кімнату", then "Зберегти" while there are changes, otherwise "Увійти". Nothing is lost on an error: the drawing stays.
 */
export function MyRoom({ inRoom, onGo, onClose }: { inRoom: boolean; onGo: (room: string, token?: string) => void; onClose: () => void }) {
  const [room, setRoom] = useState<MyRoomData | null | undefined>(undefined), [draft, setDraft] = useState<{ layout: FloorLayout; style: FloorStyle } | null>(null);
  const [name, setName] = useState(''), [kind, setKind] = useState<RoomKind>('private'), [busy, setBusy] = useState(false), [error, setError] = useState(''), [note, setNote] = useState(''), [token, setToken] = useState<string | undefined>();
  const [sure, setSure] = useState(false);
  const load = useCallback(() => { setError(''); void rpc<MyRoomData | null>('my_room').then((r) => {
    setRoom(r);
    if (!r) return setDraft(null);
    // A room drawn on the old, larger grid no longer fits: it opens as the starter room, and saving replaces it.
    try { sanitizeRoom(r.layout, r.style); setDraft({ layout: r.layout, style: r.style }); } catch { setDraft({ layout: STARTER, style: r.style }); setNote('Кімнату зменшено до 15 на 12 м, тому стару схему скинуто. Збережіть, щоб оновити.'); }
  }, (e) => { setRoom(null); setError(say(e)); }); }, []);
  useEffect(load, [load]);
  const problems = useMemo(() => (draft ? layoutProblems('upper', draft.layout, ROOM_GRID, false) : []), [draft]);
  const dirty = !!room && !!draft && JSON.stringify(draft) !== JSON.stringify({ layout: room.layout, style: room.style });
  const run = (job: () => Promise<void>) => { setBusy(true); setError(''); setNote(''); void job().catch((e) => setError(say(e))).finally(() => setBusy(false)); };
  const taken = (r: MyRoomData) => { setRoom(r); setDraft({ layout: r.layout, style: r.style }); if (r.token) setToken(r.token); };

  const create = () => run(async () => { taken(await rpc<MyRoomData>('room_create', { name, kind, layout: STARTER, style: DEFAULT_INTERIOR_CONFIG.floors.upper })); setNote('Кімнату створено'); });
  const save = () => run(async () => { taken(await rpc<MyRoomData>('room_save', draft!)); setNote('Збережено'); });
  const access = (next: RoomKind) => run(async () => { setToken(undefined); taken(await rpc<MyRoomData>('room_access', { kind: next })); setNote(next === 'private' ? 'Новий ключ: старе посилання більше не діє' : 'Кімната відкрита для всіх'); });
  const remove = () => run(async () => { await rpc('room_delete'); setRoom(null); setDraft(null); setToken(undefined); setSure(false); });
  const copy = () => { const text = link(room!, token); void navigator.clipboard?.writeText(text).then(() => setNote('Посилання скопійовано'), () => setNote(text)); };

  return (
    <GameScreen title="Моя кімната" onClose={onClose}>
      <div className="mx-auto grid h-fit max-h-full w-full max-w-[1100px] content-start gap-4 self-start overflow-y-auto bg-[#fffdf8] p-3 text-left [touch-action:pan-y]" style={{ color: color.wood }}>
        {room === undefined && <p role="status" className="font-bold">Завантажуємо кімнату…</p>}
        {error && <p role="alert" className="panel p-3 font-bold text-cherry">{error}</p>}
        {room === null && <form className="panel grid gap-3 p-4" onSubmit={(e) => { e.preventDefault(); create(); }}>
          <h3 className="text-lg font-black">У вас ще немає кімнати</h3>
          <label className="grid gap-1 text-sm font-bold">Назва<input className="field" maxLength={ROOM_NAME} value={name} onChange={(e) => setName(e.target.value)} placeholder="Наприклад, Тихий куток" /></label>
          <div className="flex gap-2" role="group" aria-label="Хто може зайти">{(['private', 'public'] as const).map((k) => <button type="button" key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'private' ? 'Лише за посиланням' : 'Для всіх'}</button>)}</div>
          <button className="btn btn-primary min-h-11 w-fit" disabled={busy || name.trim().length < 2}>{busy ? 'Створюємо…' : 'Створити кімнату'}</button>
        </form>}
        {room && draft && <>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-black">{room.name}</h3><span className="chip" aria-label={room.private ? 'Приватна' : 'Відкрита'}>{room.private ? 'Лише за посиланням' : 'Для всіх'}</span>
            <span className="text-sm font-bold opacity-70">Предметів: {draft.layout.props.length} з {ROOM_PROPS}</span>
          </div>
          <FloorEditor floor="upper" title={room.name} layout={draft.layout} style={draft.style} reset={STARTER} grid={ROOM_GRID} allow={allowed} maxProps={ROOM_PROPS}
            onLayout={(layout) => { setNote(''); setDraft({ ...draft, layout }); }} onStyle={(patch) => { setNote(''); setDraft({ ...draft, style: { ...draft.style, ...patch } }); }} />
          {problems.length > 0 && <div role="alert" className="panel p-3 text-sm font-bold text-cherry"><p className="font-black">Не можна зберегти, поки це не виправлено:</p><ul className="list-disc pl-5">{problems.slice(0, 6).map((p) => <li key={p}>{p}</li>)}</ul></div>}
          {note && <p role="status" className="font-bold">{note}</p>}
          <div className="sticky bottom-0 flex flex-wrap gap-2 bg-[#fffdf8] p-2">
            {dirty ? <button className="btn btn-primary min-h-11" disabled={busy || problems.length > 0} onClick={save}>{busy ? 'Зберігаємо…' : 'Зберегти'}</button>
              : <button className="btn btn-primary min-h-11" disabled={busy || inRoom} onClick={() => { onGo(room.id); onClose(); }}>{inRoom ? 'Ви вже тут' : 'Увійти'}</button>}
            <button className="btn btn-ghost min-h-11" disabled={room.private && !token} onClick={copy}>Скопіювати посилання</button>
            {room.private ? <button className="btn btn-ghost min-h-11" disabled={busy} onClick={() => access('private')}>Новий ключ</button> : <button className="btn btn-ghost min-h-11" disabled={busy} onClick={() => access('private')}>Зробити приватною</button>}
            {room.private && <button className="btn btn-ghost min-h-11" disabled={busy} onClick={() => access('public')}>Відкрити для всіх</button>}
            {sure ? <button className="btn btn-ghost min-h-11 text-cherry" disabled={busy} onClick={remove}>Так, видалити кімнату</button> : <button className="btn btn-ghost min-h-11 text-cherry" onClick={() => setSure(true)}>Видалити</button>}
          </div>
          {room.private && !token && <p className="text-sm font-bold opacity-70">Посилання з ключем показується один раз після створення чи нового ключа. Якщо його немає, зробіть новий ключ.</p>}
        </>}
      </div>
    </GameScreen>
  );
}
