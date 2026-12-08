import { useCallback, useEffect, useState } from 'react';
import { DEBUG } from '../env';
import type { Bid } from '../game/auction';
import { Access } from './Access';
import { AdsAdmin } from './AdsAdmin';
import { Events } from './Events';
import { Music } from './Music';
import { Overview } from './Overview';
import { People } from './People';
import { Player } from './Player';
import { Rooms } from './Rooms';
import { TvAdmin } from './TvAdmin';
import { api, type Overview as Data } from './api';

const TABS = { overview: 'Огляд', people: 'Люди', ads: 'Реклама', rooms: 'Зали', music: 'Музика', tv: 'Телевізор', events: 'Події', access: 'Доступ' } as const;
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
  const [tab, setTab] = useState<Tab>(!embedded && location.hash === '#plan' ? 'rooms' : 'overview'), [o, setO] = useState<Data | null>(null), [bids, setBids] = useState<Bid[]>([]), [error, setError] = useState(''), [player, setPlayer] = useState<string | null>(!embedded && location.hash.startsWith('#user/') ? location.hash.slice(6) : null);
  // A player's page has an address of its own, so it can be opened in another tab and shared with other admins.
  const open = (id: string | null) => { setPlayer(id); if (!embedded) history.replaceState(null, '', id ? `#user/${id}` : location.pathname); };
  const load = useCallback(() => Promise.all([api.overview().then(setO), api.bids().then(setBids)]).then(() => setError('')).catch((e: Error) => setError(e.message)), []);
  useEffect(() => { void load(); const t = setInterval(() => void load(), 30000); return () => clearInterval(t); }, [load]);
  const act = (p: Promise<unknown>) => void p.then(load).catch((e: Error) => setError(e.message));
  const online = o?.halls.reduce((a, h) => a + h.people, 0) ?? 0, wait = bids.filter((b) => b.status === 'pending').length;
  const badge: Partial<Record<Tab, number>> = { ads: wait };
  return (
    <main className={embedded ? 'admin-embed p-3 md:p-5' : 'admin p-4 md:p-8'}>
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto w-full text-xl font-black sm:w-auto md:text-2xl">{embedded ? 'Штаб' : 'BarBoss: адміністрування'}</h1>
        {embedded ? <button className="btn btn-primary" onClick={onOut}>Вийти з кімнати</button> : <><a className="btn btn-ghost !px-3" href="/">До гри</a>{DEBUG && <a className="btn btn-ghost !px-3" href="/?test">Тест із гостями</a>}<button className="btn btn-ghost !px-3" onClick={onOut}>Вийти</button></>}
      </header>
      {/* One row that scrolls sideways on a phone, so the sticky bar never takes half the screen. */}
      <nav className={`sticky top-0 z-20 mb-4 flex gap-2 overflow-x-auto border-b border-wood/15 bg-cream pb-3 pt-1 md:-mx-1 md:flex-wrap md:px-1 ${embedded ? '-mx-3 px-3' : '-mx-4 px-4'}`} aria-label="Розділи">{(Object.keys(TABS) as Tab[]).map((t) => <button key={t} className="chip shrink-0" aria-pressed={!player && t === tab} onClick={() => { setTab(t); if (player) open(null); }}>{TABS[t]}{!!badge[t] && <b className="ml-1.5 rounded-full bg-cherry px-1.5 text-xs text-white">{badge[t]}</b>}</button>)}</nav>
      {/* Errors sit at the bottom of the screen, so one from a button far down the page is still seen. */}
      {error && <div role="alert" className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-xl items-center gap-3 rounded-xl bg-cherry p-3 pl-4 font-bold text-white shadow-lg"><p className="min-w-0 flex-1 break-words">{error}</p><button className="btn shrink-0 bg-white/15 !px-3 text-white" onClick={() => setError('')}>Закрити</button></div>}
      {player && <Player id={player} nicks={o?.online?.map((x) => x.nick) ?? []} onBack={() => open(null)} onError={setError} onChanged={load} />}
      {!player && tab === 'overview' && <Overview data={o} online={online} onError={setError} onGo={setTab} />}
      {!player && tab === 'people' && <People onError={setError} onOpen={open} />}
      {!player && tab === 'ads' && !o && <p className="font-bold">Завантажую…</p>}
      {!player && tab === 'ads' && o && <AdsAdmin bids={bids} slots={o.slots} onSet={(id, s, note) => act(api.setBid(id, s, note))} onSlot={(x) => act(api.setSlot(x))} />}
      {!player && tab === 'rooms' && <Rooms o={o} embedded={embedded} onError={setError} start={!embedded && location.hash === '#plan' ? 'editor' : 'plans'} />}
      {!player && tab === 'music' && <Music onError={setError} />}
      {!player && tab === 'tv' && <TvAdmin onError={setError} />}
      {!player && tab === 'events' && <Events onError={setError} />}
      {!player && tab === 'access' && <Access onError={setError} />}
    </main>
  );
}
