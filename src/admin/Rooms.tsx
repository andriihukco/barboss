import { useCallback, useEffect, useMemo, useState } from 'react';
import { PLAN_COUNT, ROOMS, type Growth } from '../game/growth';
import { sanitizePlan } from '../game/layout';
import { EMPTY_PLAN, type PlanConfig } from '../game/plan-types';
import { api, type Overview, type PlanSlot, type Plans } from './api';
import { InteriorEditor } from './Interior';
import { PlanEditor } from './PlanEditor';

type View = 'plans' | 'live' | 'style';
const VIEWS: Record<View, string> = { plans: 'Плани і ріст', live: 'Зараз у залах', style: 'Стиль і меблі' };

const summary = (c: PlanConfig) => {
  const parts = [c.added.length && `додано ${c.added.length}`, Object.keys(c.moved).length && `переставлено ${Object.keys(c.moved).length}`, Object.keys(c.swapped).length && `замінено ${Object.keys(c.swapped).length}`, c.removed.length && `прибрано ${c.removed.length}`, Object.keys(c.doors).length && `дверей ${Object.keys(c.doors).length}`].filter(Boolean);
  return parts.length ? parts.join(', ') : 'початкова зала без змін';
};

/** Rooms: the 10 plans and when each room opens, the live halls, and the look of the interior, in one place. */
export function Rooms({ o, embedded, onError, start }: { o: Overview | null; embedded: boolean; onError: (m: string) => void; start: 'plans' | 'editor' }) {
  const [view, setView] = useState<View>('plans'), [state, setState] = useState<Plans | null>(null), [edit, setEdit] = useState<{ slot: number; random: boolean } | null>(start === 'editor' && !embedded ? { slot: 0, random: false } : null);
  const load = useCallback(() => api.plans().then((p) => setState({ ...p, plans: p.plans.map((x) => ({ ...x, config: safe(x.config) })) })).catch((e: Error) => onError(e.message)), [onError]);
  useEffect(() => { void load(); }, [load]);
  const current = state?.plans.find((p) => p.slot === edit?.slot);
  if (edit && current && !embedded) {
    return (
      <section className="grid gap-3">
        <button className="btn btn-ghost w-fit" onClick={() => { setEdit(null); void load(); }}>← До планів</button>
        <PlanEditor key={`${edit.slot}${edit.random}`} onError={onError} initial={current.config} title={`${current.name || `План ${current.slot + 1}`}`} random={edit.random} onSave={(config) => api.savePlan(current.slot, current.name, config).then((r) => { void load(); return r.config; })} />
      </section>
    );
  }
  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Розділ залів">{(Object.keys(VIEWS) as View[]).map((v) => <button key={v} className="chip" aria-pressed={view === v} onClick={() => setView(v)}>{VIEWS[v]}</button>)}</div>
      {view === 'live' && (o?.halls.length ? <Table halls={o.halls} /> : <p className="font-bold">Зараз у залах нікого немає.</p>)}
      {view === 'style' && <InteriorEditor onError={onError} />}
      {view === 'plans' && (state
        ? <Plans state={state} embedded={embedded} onError={onError} onEdit={(slot, random) => setEdit({ slot, random })} onChange={setState} />
        : <p className="font-bold">Завантажую плани…</p>)}
    </section>
  );
}

const safe = (c: PlanConfig): PlanConfig => { try { return sanitizePlan(c); } catch { return EMPTY_PLAN; } };
const Table = ({ halls }: { halls: { hall: number; people: number }[] }) => <div className="overflow-x-auto"><table className="w-full min-w-[320px] text-left"><thead><tr><th>Зала</th><th>Людей</th></tr></thead><tbody>{halls.map((h) => <tr key={h.hall}><td>№{h.hall}</td><td>{h.people} із 24</td></tr>)}</tbody></table></div>;

function Plans({ state, embedded, onError, onEdit, onChange }: { state: Plans; embedded: boolean; onError: (m: string) => void; onEdit: (slot: number, random: boolean) => void; onChange: (p: Plans) => void }) {
  const [growth, setGrowth] = useState<Growth>(state.growth), [saving, setSaving] = useState(false), [notice, setNotice] = useState('');
  const dirty = JSON.stringify(growth) !== JSON.stringify(state.growth), names = useMemo(() => state.plans.map((p) => p.name || `План ${p.slot + 1}`), [state.plans]);
  const room = (id: string, patch: Partial<Growth['rooms'][number]>) => setGrowth({ ...growth, rooms: growth.rooms.map((r) => (r.room === id ? { ...r, ...patch } : r)) });
  const save = () => { setSaving(true); setNotice(''); api.setGrowth(growth).then((g) => { setGrowth(g); onChange({ ...state, growth: g }); setNotice('Збережено. Зали оновляться в грі за кілька секунд.'); }).catch((e: Error) => onError(e.message)).finally(() => setSaving(false)); };
  const rename = (p: PlanSlot, name: string) => api.savePlan(p.slot, name, p.config).then((r) => onChange({ ...state, plans: state.plans.map((x) => (x.slot === r.slot ? { ...x, name: r.name } : x)) })).catch((e: Error) => onError(e.message));
  return (
    <>
      <fieldset className="grid gap-3 rounded-xl border border-wood/20 p-3">
        <legend className="px-1 text-lg font-black">Зали відкриваються з ростом гравців</legend>
        <p className="max-w-3xl text-sm font-bold text-wood/75">Кожна зала показує один із {PLAN_COUNT} планів. Коли зареєстрованих гравців стає досить, наступна зала відкривається з обраним планом. Поки зала закрита, вона порожня. Зараз гравців: <b>{state.players.toLocaleString('uk-UA')}</b>.</p>
        <label className="flex items-center gap-3 text-lg font-extrabold"><input type="checkbox" className="h-6 w-6" checked={growth.enabled} onChange={(e) => setGrowth({ ...growth, enabled: e.target.checked })} />{growth.enabled ? 'Ріст увімкнено: зали відкриваються за порогами' : 'Ріст вимкнено: усі зали відкриті'}</label>
        <div className="grid gap-2">
          {growth.rooms.map((r, i) => {
            const label = ROOMS.find((x) => x.id === r.room)?.label ?? r.room, open = !growth.enabled || state.players >= r.at;
            return (
              <div key={r.room} className="grid items-center gap-2 rounded-lg bg-cream-2 p-2 md:grid-cols-[1.2fr_1.4fr_1.6fr_auto]">
                <b>{i + 1}. {label}</b>
                {r.room === 'hall' ? <span className="text-sm font-bold">завжди відкрита</span> : <label className="flex items-center gap-2 text-sm font-bold">від<input aria-label={`Скільки гравців відкриває: ${label}`} type="number" min={0} className="field w-24" value={r.at} onChange={(e) => room(r.room, { at: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />гравців</label>}
                <label className="flex items-center gap-2 text-sm font-bold">план<select aria-label={`План для: ${label}`} className="field" value={r.plan} onChange={(e) => room(r.room, { plan: Number(e.target.value) })}>{names.map((n, k) => <option key={k} value={k}>{n}</option>)}</select></label>
                <span className={`text-sm font-black ${open ? 'text-emerald-800' : 'text-wood/60'}`}>{open ? 'відкрита' : 'закрита'}</span>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3"><button className="btn btn-primary" disabled={!dirty || saving} onClick={save}>{saving ? 'Зберігаю…' : 'Зберегти й застосувати'}</button>{notice && <span role="status" className="text-sm font-bold text-emerald-800">{notice}</span>}</div>
      </fieldset>
      <div>
        <h2 className="mb-2 text-lg font-black">Плани ({PLAN_COUNT})</h2>
        {embedded && <p className="mb-2 font-bold">Редактор плану потребує великого екрана: він відкривається окремою вкладкою, ви вже увійшли. <a className="underline" href="/admin#plan" target="_blank" rel="noopener noreferrer">Відкрити</a></p>}
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {state.plans.map((p) => {
            const using = state.growth.rooms.filter((r) => r.plan === p.slot).map((r) => ROOMS.find((x) => x.id === r.room)?.label);
            return (
              <li key={p.slot} className="grid gap-2 rounded-xl border border-wood/20 p-3">
                <input aria-label={`Назва плану ${p.slot + 1}`} className="field font-extrabold" maxLength={40} defaultValue={p.name || `План ${p.slot + 1}`} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== p.name) void rename(p, v); }} />
                <p className="text-xs font-bold text-wood/70">{summary(p.config)}</p>
                <p className="text-xs font-bold">{using.length ? `Показується: ${using.join(', ')}` : 'Поки ніде не показується'}</p>
                {!embedded && <div className="flex gap-2"><button className="btn btn-primary" onClick={() => onEdit(p.slot, false)}>Редагувати</button><button className="btn btn-ghost" onClick={() => onEdit(p.slot, true)}>🎲 Випадковий</button></div>}
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
