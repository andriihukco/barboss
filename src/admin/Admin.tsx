import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { DEBUG } from '../env';
import { STATUS, STEPS, type Bid, type BidStatus, type Slot } from '../game/auction';
import { FURNITURE_SLOTS, type CustomFloor, type FloorTexture, type InteriorConfig, type Wallpaper } from '../game/interior-style';
import { AD_SLOTS } from '../game/layout';
import { PlanEditor } from './PlanEditor';
import { api, type Overview, type User, type Visit } from './api';

const date = (iso: string) => new Date(iso).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const place = (n: number) => AD_SLOTS.find((s) => s.id === n)?.name ?? `Місце ${n}`;
const TABS = { bids: 'Ставки', slots: 'Рекламні місця', users: 'Користувачі', visits: 'Візити', halls: 'Зали', interior: 'Інтер’єр', plan: 'План зали', season: 'Свято', access: 'Доступ' } as const;
type Tab = keyof typeof TABS;

export default function Admin() {
  const [inside, setInside] = useState<boolean | null>(null);
  useEffect(() => { void api.signedIn().then(setInside); }, []);
  if (inside === null) return <main className="admin p-8 font-bold">Завантаження…</main>;
  return inside ? <Panel onOut={() => void api.signOut().then(() => setInside(false))} /> : <SignIn onIn={() => setInside(true)} />;
}

function SignIn({ onIn }: { onIn: () => void }) {
  const [password, setPassword] = useState(''), [error, setError] = useState('');
  return (
    <main className="admin grid place-items-center p-4">
      <form className="grid w-full max-w-sm gap-3" onSubmit={(e) => { e.preventDefault(); api.signIn(password).then(onIn).catch((x: Error) => setError(x.message)); }}>
        <h1 className="text-2xl font-black">BarBoss: адміністрування</h1>
        <label className="text-sm font-extrabold">Пароль<input className="field mt-1 w-full text-base" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p role="alert" className="font-bold text-cherry">{error}</p>}
        <button className="btn btn-primary">Увійти</button>
      </form>
    </main>
  );
}

/** The admin tools. Embedded, they live in the staff room of the game; on their own they are the /admin page. */
export function Panel({ onOut, embedded = false }: { onOut: () => void; embedded?: boolean }) {
  const [tab, setTab] = useState<Tab>(!embedded && location.hash === '#plan' ? 'plan' : 'bids'), [o, setO] = useState<Overview | null>(null), [bids, setBids] = useState<Bid[]>([]), [error, setError] = useState('');
  const load = useCallback(() => Promise.all([api.overview().then(setO), api.bids().then(setBids)]).then(() => setError('')).catch((e: Error) => setError(e.message)), []);
  useEffect(() => { void load(); const t = setInterval(() => void load(), 30000); return () => clearInterval(t); }, [load]);
  const act = (p: Promise<unknown>) => void p.then(load).catch((e: Error) => setError(e.message));
  const online = o?.halls.reduce((a, h) => a + h.people, 0) ?? 0, wait = bids.filter((b) => b.status === 'pending').length;
  return (
    <main className={embedded ? 'admin-embed p-3 md:p-5' : 'admin p-4 md:p-8'}>
      <header className="mb-4 flex flex-wrap items-center gap-3"><h1 className="mr-auto text-2xl font-black">{embedded ? 'Штаб' : 'BarBoss: адміністрування'}</h1>{embedded ? <button className="btn btn-primary" onClick={onOut}>Вийти з кімнати</button> : <><a className="btn btn-ghost" href="/">До гри</a>{DEBUG && <a className="btn btn-ghost" href="/?test">Тест із гостями</a>}<button className="btn btn-ghost" onClick={onOut}>Вийти</button></>}</header>
      {error && <p role="alert" className="mb-4 rounded-xl bg-cherry p-3 font-bold text-white">{error}</p>}
      {o && <dl className="mb-6 flex flex-wrap gap-x-10 gap-y-3">{([['Користувачів', o.users], ['За добу', o.today], ['Зараз у грі', online], ['Чекають перевірки', wait], ['Дохід, грн', o.income]] as const).map(([k, v]) => <div key={k}><dt className="text-sm font-bold text-wood/75">{k}</dt><dd className="text-2xl font-black tabular-nums">{v.toLocaleString('uk-UA')}</dd></div>)}</dl>}
      <nav className="mb-4 flex flex-wrap gap-2">{(Object.keys(TABS) as Tab[]).map((t) => <button key={t} className="chip" aria-pressed={t === tab} onClick={() => setTab(t)}>{TABS[t]}</button>)}</nav>
      {tab === 'bids' && <Bids bids={bids} onSet={(id, s, note) => act(api.setBid(id, s, note))} />}
      {tab === 'slots' && o && <Table head={['Місце', 'Напис, коли реклами немає', 'Підпис', 'Найменша ставка', 'Наступна ставка', '']}>{o.slots.map((s) => <SlotRow key={s.slot} slot={s} onSave={(x) => act(api.setSlot(x))} />)}</Table>}
      {tab === 'users' && <Users onError={setError} />}
      {tab === 'visits' && <Visits onError={setError} />}
      {tab === 'halls' && (o?.halls.length ? <Table head={['Зала', 'Людей']}>{o.halls.map((h) => <tr key={h.hall}><td>№{h.hall}</td><td>{h.people} із 24</td></tr>)}</Table> : <p className="font-bold">Зараз у залах нікого немає.</p>)}
      {tab === 'interior' && <InteriorEditor onError={setError} />}
      {tab === 'season' && <Season onError={setError} />}
      {tab === 'access' && <Access onError={setError} />}
      {tab === 'plan' && !embedded && <PlanEditor onError={setError} />}
      {tab === 'plan' && embedded && (
        <section className="grid gap-3">
          <p className="font-bold">Редактор плану зали потребує великого екрана: з бібліотекою меблів, 3D-виглядом і дверима. Він відкривається окремою вкладкою, ви вже увійшли.</p>
          <a className="btn btn-primary w-fit" href="/admin#plan" target="_blank" rel="noopener noreferrer">Відкрити редактор плану</a>
        </section>
      )}
    </main>
  );
}
const Table = ({ head, children }: { head: string[]; children: ReactNode }) => <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left"><thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;

const FLOOR_NAMES: Record<CustomFloor, string> = { upper: 'Верхній поверх', basement: 'Підвал' };
const WALLPAPER_NAMES: Record<Wallpaper, string> = { plain: 'Однотонні', stripe: 'Вертикальні смуги', diamond: 'Ромби', panel: 'Панелі' };
const FLOOR_TEXTURE_NAMES: Record<FloorTexture, string> = { flagstone: 'Кам’яна плитка', oak: 'Дерев’яні дошки', checker: 'Шахова плитка' };

function Season({ onError }: { onError: (message: string) => void }) {
  const [on, setOn] = useState<boolean | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { void api.theme().then((t) => setOn(t.christmas)).catch(() => onError('Не вдалося прочитати тему')); }, [onError]);
  if (on === null) return <p className="font-bold">Завантажую…</p>;
  const flip = () => { setBusy(true); onError(''); api.setTheme(!on).then((t) => setOn(t.christmas)).catch((e: Error) => onError(e.message)).finally(() => setBusy(false)); };
  return (
    <section className="grid max-w-xl gap-3">
      <h2 className="text-xl font-black">Різдвяна тема</h2>
      <p className="font-bold text-wood/80">Надворі іде сніг, тротуари, парк і дерева під снігом, квітів немає. У залах ялинки й гірлянди. Гравці у залах бачать зміну за кілька секунд: сторінка перезавантажується сама.</p>
      <label className="flex items-center gap-3 text-lg font-extrabold"><input type="checkbox" className="h-6 w-6" checked={on} disabled={busy} onChange={flip} />{on ? 'Різдво увімкнено' : 'Різдво вимкнено'}</label>
    </section>
  );
}

function Access({ onError }: { onError: (message: string) => void }) {
  const [current, setCurrent] = useState(''), [password, setPassword] = useState(''), [again, setAgain] = useState(''), [pin, setPin] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); onError(''); setNotice('');
    if (password !== again) return onError('Нові паролі не збігаються');
    setBusy(true);
    api.setCodes(current, password, pin.toUpperCase()).then(() => { setNotice('Збережено. Новий пароль уже діє, інші сеанси адміна закрито.'); setCurrent(''); setPassword(''); setAgain(''); setPin(''); }).catch((x: Error) => onError(x.message)).finally(() => setBusy(false));
  };
  return (
    <form className="grid max-w-sm gap-3" onSubmit={submit}>
      <h2 className="text-xl font-black">Пароль і код дверей</h2>
      <p className="font-bold text-wood/80">Залиште поле порожнім, якщо його міняти не треба. Потрібен чинний пароль.</p>
      <label className="text-sm font-extrabold">Чинний пароль<input className="field mt-1 w-full text-base" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
      <label className="text-sm font-extrabold">Новий пароль (від 10 символів)<input className="field mt-1 w-full text-base" type="password" autoComplete="new-password" minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <label className="text-sm font-extrabold">Новий пароль ще раз<input className="field mt-1 w-full text-base" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></label>
      <label className="text-sm font-extrabold">Новий код дверей (дві літери й дві цифри)<input className="field mt-1 w-full text-base uppercase" maxLength={4} pattern="[A-Za-z]{2}[0-9]{2}" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} /></label>
      {notice && <p role="status" className="font-bold text-wood">{notice}</p>}
      <button className="btn btn-primary" disabled={busy || (!password && !pin)}>Зберегти</button>
    </form>
  );
}

function InteriorEditor({ onError }: { onError: (message: string) => void }) {
  const [draft, setDraft] = useState<InteriorConfig | null>(null), [saved, setSaved] = useState<InteriorConfig | null>(null);
  const [floor, setFloor] = useState<CustomFloor>('upper'), [saving, setSaving] = useState(false), [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    void api.interior().then((config) => { if (active) { setDraft(config); setSaved(config); } }).catch((e: Error) => { if (active) onError(e.message); });
    return () => { active = false; };
  }, [onError]);
  if (!draft || !saved) return <p className="font-bold">Завантажую налаштування інтер’єру…</p>;

  const style = draft.floors[floor], dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const updateStyle = (patch: Partial<typeof style>) => setDraft({ ...draft, floors: { ...draft.floors, [floor]: { ...style, ...patch } } });
  const updateFurniture = (id: string, model: string, original: string) => {
    const furniture = { ...draft.furniture };
    if (model === original) delete furniture[id]; else furniture[id] = model;
    setDraft({ ...draft, furniture });
  };
  const save = () => {
    setSaving(true); setNotice('');
    void api.setInterior(draft).then((config) => {
      setDraft(config); setSaved(config); setNotice('Зміни збережено й застосовано в активних залах.');
    }).catch((e: Error) => onError(e.message)).finally(() => setSaving(false));
  };
  const slots = FURNITURE_SLOTS.filter((slot) => slot.floor === floor);

  return (
    <section className="grid gap-4">
      <p className="text-sm font-bold text-wood/70">Зміни застосовуються до всіх залів і зберігаються для наступних запусків. Меблі — з вбудованого low-poly набору PolyMolly, варіанти підібрані за розміром і призначенням.</p>
      <div className="flex flex-wrap gap-2">{(['upper', 'basement'] as const).map((id) => <button key={id} className="chip" aria-pressed={floor === id} onClick={() => setFloor(id)}>{FLOOR_NAMES[id]}</button>)}</div>
      <fieldset className="grid gap-3 rounded-xl border border-wood/20 p-3 md:grid-cols-2">
        <legend className="px-1 font-black">Оздоблення — {FLOOR_NAMES[floor]}</legend>
        {([['Колір стін', 'wall'], ['Колір оздоблення', 'trim'], ['Колір стелі', 'ceiling']] as const).map(([label, key]) => (
          <label key={key} className="flex items-center justify-between gap-3 text-sm font-bold">{label}<input aria-label={label} type="color" className="h-10 w-14 cursor-pointer rounded" value={style[key]} onChange={(e) => updateStyle({ [key]: e.target.value })} /></label>
        ))}
        <label className="grid gap-1 text-sm font-bold">Шпалери
          <select className="field" value={style.wallpaper} onChange={(e) => updateStyle({ wallpaper: e.target.value as Wallpaper })}>{(Object.keys(WALLPAPER_NAMES) as Wallpaper[]).map((id) => <option key={id} value={id}>{WALLPAPER_NAMES[id]}</option>)}</select>
        </label>
        <label className="grid gap-1 text-sm font-bold">Підлога
          <select className="field" value={style.floorTexture} onChange={(e) => updateStyle({ floorTexture: e.target.value as FloorTexture })}>{(Object.keys(FLOOR_TEXTURE_NAMES) as FloorTexture[]).map((id) => <option key={id} value={id}>{FLOOR_TEXTURE_NAMES[id]}</option>)}</select>
        </label>
      </fieldset>
      <div className="grid gap-3">
        <h2 className="font-black">Меблі та декор — {FLOOR_NAMES[floor]}</h2>
        {Array.from(new Set(slots.map((slot) => slot.room))).map((room) => {
          const roomSlots = slots.filter((slot) => slot.room === room);
          return <fieldset key={room} className="grid gap-2 rounded-xl border border-wood/20 p-3">
            <legend className="px-1 font-extrabold">{roomSlots[0].roomLabel}</legend>
            {roomSlots.map((slot) => (
              <label key={slot.id} className="grid gap-1 text-sm font-bold md:grid-cols-[1fr_1.2fr] md:items-center">
                {slot.label}
                <select className="field" aria-label={`${roomSlots[0].roomLabel}: ${slot.label}`} value={draft.furniture[slot.id] ?? slot.model} onChange={(e) => updateFurniture(slot.id, e.target.value, slot.model)}>
                  {slot.options.map((id) => <option key={id} value={id}>{id === slot.model ? `${slot.label} (за замовчуванням)` : (FURNITURE_SLOTS.find((item) => item.model === id)?.label ?? id)}</option>)}
                </select>
              </label>
            ))}
          </fieldset>;
        })}
      </div>
      {notice && <p role="status" className="font-bold text-emerald-800">{notice}</p>}
      <button className="btn btn-primary w-fit" disabled={!dirty || saving} onClick={save}>{saving ? 'Зберігаю…' : 'Зберегти й застосувати'}</button>
    </section>
  );
}

function Bids({ bids, onSet }: { bids: Bid[]; onSet: (id: string, s: BidStatus, note: string) => void }) {
  const [only, setOnly] = useState<BidStatus | ''>(''), [note, setNote] = useState<Record<string, string>>({}), list = bids.filter((b) => !only || b.status === only);
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2"><button className="chip" aria-pressed={!only} onClick={() => setOnly('')}>Усі: {bids.length}</button>{(Object.keys(STATUS) as BidStatus[]).map((s) => { const n = bids.filter((b) => b.status === s).length; return n > 0 && <button key={s} className="chip" aria-pressed={only === s} onClick={() => setOnly(s)}>{STATUS[s]}: {n}</button>; })}</div>
      {!list.length && <p className="font-bold">Ставок поки немає. Гравці роблять їх кнопкою «Реклама» у грі.</p>}
      {list.map((b) => (
        <article key={b.id} className="grid gap-4 border-t border-wood/15 py-4 md:grid-cols-[180px_1fr_240px]">
          {b.image_url ? <a href={b.image_url} target="_blank" rel="noopener noreferrer"><img src={b.image_url} alt={b.title} className="max-h-36 w-full rounded-lg object-contain" /></a> : <div className="grid min-h-20 place-items-center rounded-lg bg-cream-2 text-sm font-bold">Без картинки</div>}
          <div className="min-w-0"><h3 className="text-lg font-black">{b.title}</h3><p>{b.subtitle}</p>
            <p className="mt-2 text-sm"><b>{b.amount.toLocaleString('uk-UA')} грн</b>, {place(b.slot)}</p>
            {b.link_url && <p className="break-all text-sm">Посилання: {b.link_url}</p>}
            {b.details && <p className="whitespace-pre-line text-sm">Докладніше: {b.details}</p>}
            {b.frames?.length ? <div className="mt-2 flex flex-wrap gap-2" aria-label="Додаткові картинки">{b.frames.map((f, i) => <figure key={i} className="w-28 text-xs">{f.image ? <a href={`/api/ads/${f.image}.jpg`} target="_blank" rel="noopener noreferrer"><img src={`/api/ads/${f.image}.jpg`} alt={f.title} className="h-16 w-full rounded object-cover" /></a> : <div className="grid h-16 place-items-center rounded bg-cream-2">без картинки</div>}<figcaption className="truncate font-bold">{f.title}</figcaption></figure>)}</div> : null}
            <p className="break-all text-sm">Контакт: {b.contact}</p><p className="text-sm text-wood/75">Подано {date(b.created_at)}{b.ends_at ? `, до ${date(b.ends_at)}` : ''}, бачили {b.views}, відкрили {b.opens}, перейшли {b.clicks}</p>
          </div>
          <div className="grid content-start gap-2"><b>{STATUS[b.status]}</b>
            {STEPS[b.status].length > 0 && <input aria-label="Примітка для рекламодавця" placeholder="Примітка для рекламодавця" maxLength={200} className="field text-sm" value={note[b.id] ?? b.note} onChange={(e) => setNote({ ...note, [b.id]: e.target.value })} />}
            {STEPS[b.status].map(([s, label], i) => <button key={s} className={`btn ${i ? 'btn-ghost' : 'btn-primary'}`} onClick={() => onSet(b.id, s, note[b.id] ?? b.note)}>{label}</button>)}
          </div>
        </article>
      ))}
    </>
  );
}
function SlotRow({ slot, onSave }: { slot: Slot; onSave: (s: Slot) => void }) {
  const [s, setS] = useState(slot), dirty = s.title !== slot.title || s.subtitle !== slot.subtitle || s.min_bid !== slot.min_bid;
  return <tr><td>{place(s.slot)}</td><td><input aria-label="Напис" className="field w-full text-sm" maxLength={60} value={s.title} onChange={(e) => setS({ ...s, title: e.target.value })} /></td><td><input aria-label="Підпис" className="field w-full text-sm" maxLength={90} value={s.subtitle} onChange={(e) => setS({ ...s, subtitle: e.target.value })} /></td><td><input aria-label="Найменша ставка" type="number" min={1} className="field w-28 text-sm" value={s.min_bid} onChange={(e) => setS({ ...s, min_bid: Math.max(1, Number(e.target.value)) })} /></td><td className="tabular-nums">{slot.next_bid} грн</td><td><button className="btn btn-primary" disabled={!dirty} onClick={() => onSave(s)}>Зберегти</button></td></tr>;
}
function Visits({ onError }: { onError: (t: string) => void }) {
  const [list, setList] = useState<Visit[] | null>(null);
  useEffect(() => { void api.visits().then(setList).catch((e: Error) => onError(e.message)); }, [onError]);
  if (!list) return <p className="opacity-70">Завантажую…</p>;
  if (!list.length) return <p className="opacity-70">Візитів ще немає.</p>;
  return <Table head={['Коли', 'Ім’я', 'Пристрій', 'Тип', 'Місце', 'Адреса (IP)']}>{list.map((v) => <tr key={v.id}><td>{date(v.created_at)}</td><td className="font-extrabold">{v.name || 'Без імені'}</td><td>{v.device}</td><td>{v.kind}</td><td>{v.place || '—'}</td><td>{v.first ? 'нова' : `вже бувала${v.players_on_ip > 1 ? `, гравців: ${v.players_on_ip}` : ''}`}</td></tr>)}</Table>;
}

function Users({ onError }: { onError: (t: string) => void }) {
  const [list, setList] = useState<User[]>([]), [search, setSearch] = useState(''), [page, setPage] = useState(0);
  const load = useCallback(() => void api.users(search, page).then(setList).catch((e: Error) => onError(e.message)), [search, page, onError]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const [wipe, setWipe] = useState(false), [word, setWord] = useState('');
  const remove = (id: string | null, text: string) => { if (id !== null && !confirm(text)) return; void api.removeUsers(id).then(() => { setWipe(false); setWord(''); load(); }).catch((e: Error) => onError(e.message)); };
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {!wipe ? <button className="btn btn-ghost" onClick={() => setWipe(true)}>Видалити всіх гравців…</button> : (
          <form className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-cherry p-2" onSubmit={(e) => { e.preventDefault(); if (word === 'ВИДАЛИТИ') remove(null, ''); }}>
            <span className="text-sm font-bold">Усі гравці почнуть гру спочатку (адміни лишаться). Напиши ВИДАЛИТИ:</span>
            <input aria-label="Підтвердження" className="field w-32" value={word} onChange={(e) => setWord(e.target.value)} />
            <button className="btn btn-primary" disabled={word !== 'ВИДАЛИТИ'}>Видалити</button>
            <button type="button" className="chip" onClick={() => { setWipe(false); setWord(''); }}>Скасувати</button>
          </form>
        )}
      </div>
      <input aria-label="Пошук за ім’ям" placeholder="Пошук за ім’ям" className="field mb-3 w-full max-w-xs" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
      <Table head={['Ім’я', 'Гаманець', 'Зала', 'Був у грі', 'Зареєстровано', '']}>{list.map((u) => <tr key={u.id}><td className="font-extrabold">{u.name || 'Без імені'}</td><td className="tabular-nums">{u.wallet} ₴</td><td>{u.hall ? `№${u.hall}` : ''}</td><td>{date(u.seen_at)}</td><td>{date(u.created_at)}</td><td><button className="btn btn-ghost" onClick={() => void api.block(u.id, !u.blocked).then(load).catch((e: Error) => onError(e.message))}>{u.blocked ? 'Розблокувати' : 'Заблокувати'}</button> <button className="btn btn-ghost" onClick={() => remove(u.id, `Видалити гравця ${u.name || 'без імені'}? Він почне гру спочатку.`)}>Видалити</button></td></tr>)}</Table>
      <div className="mt-3 flex gap-2">{page > 0 && <button className="chip" onClick={() => setPage(page - 1)}>Назад</button>}{list.length === 50 && <button className="chip" onClick={() => setPage(page + 1)}>Далі</button>}</div>
    </>
  );
}
