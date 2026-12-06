import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BASE, DEFAULT_DOORS, DOORWAYS, applyPlan, checkPlan, currentPlanConfig, planItems, sanitizePlan, zoneOf, type PlanCheck } from '../game/layout';
import { CATALOG, CATALOG_BY_MODEL, DOOR_MATERIALS, DOOR_NAMES, EMPTY_PLAN, KIND_NAMES, sameKind, type DoorMaterial, type Kind, type PlanConfig, type PlanPose } from '../game/plan-types';
import { Pack } from '../models/pack';
import { randomPlan } from '../game/randomize';
import { PlanView, thumbnails, type Mode } from './planview';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const label = (model: string) => CATALOG_BY_MODEL.get(model)?.label ?? model;
const newId = (taken: Set<string>): string => { for (;;) { const id = `n${Math.random().toString(36).slice(2, 8)}`; if (!taken.has(id)) return id; } };
const AREAS: [string, number, number, number][] = [['Хол', -2, -1, 15], ['Секції ліворуч', -17, 0, 26], ['Ігрова', -7.5, -8.8, 12], ['Лаунж', 9.6, -8.8, 10]];

/** Moves a piece of furniture, built-in or added, to a new place. */
function withPose(cfg: PlanConfig, id: string, pose: PlanPose): PlanConfig {
  const a = cfg.added.find((x) => x.id === id);
  return a ? { ...cfg, added: cfg.added.map((x) => (x.id === id ? { ...x, ...pose } : x)) } : { ...cfg, moved: { ...cfg.moved, [id]: pose } };
}
function withModel(cfg: PlanConfig, id: string, model: string, original: string | undefined): PlanConfig {
  if (cfg.added.some((x) => x.id === id)) return { ...cfg, added: cfg.added.map((x) => (x.id === id ? { ...x, model } : x)) };
  const swapped = { ...cfg.swapped }; if (model === original) delete swapped[id]; else swapped[id] = model;
  return { ...cfg, swapped };
}
function without(cfg: PlanConfig, id: string): PlanConfig {
  if (cfg.added.some((x) => x.id === id)) return { ...cfg, added: cfg.added.filter((x) => x.id !== id) };
  const moved = { ...cfg.moved }, swapped = { ...cfg.swapped }; delete moved[id]; delete swapped[id];
  return { ...cfg, moved, swapped, removed: [...cfg.removed, id] };
}

/** Edits one plan of the library. `onSave` stores it and gives back what the server kept. `random` starts from a random interior. */
export function PlanEditor({ onError, initial, title, onSave, random = false }: { onError: (message: string) => void; initial: PlanConfig; title: string; onSave: (config: PlanConfig) => Promise<PlanConfig>; random?: boolean }) {
  const [pack, setPack] = useState<Pack | null>(null), [saved, setSaved] = useState<PlanConfig | null>(null), [draft, setDraft] = useState<PlanConfig>(EMPTY_PLAN);
  const [past, setPast] = useState<PlanConfig[]>([]), [future, setFuture] = useState<PlanConfig[]>([]);
  const [selected, setSelected] = useState<string | null>(null), [armed, setArmed] = useState<string | null>(null), [mode, setMode] = useState<Mode>('plan');
  const [check, setCheck] = useState<PlanCheck | null>(null), [saving, setSaving] = useState(false), [notice, setNotice] = useState(''), [thumbs, setThumbs] = useState<Record<string, string>>({}), [find, setFind] = useState(''), [failed, setFailed] = useState(false), [tries, setTries] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null), view = useRef<PlanView | null>(null);

  useEffect(() => {
    let alive = true; setFailed(false);
    void Pack.load().then((p) => {
      if (!alive) return;
      const config = sanitizePlan(initial);
      setPack(p); setSaved(config); setDraft(random ? randomPlan() : config); setThumbs(thumbnails(p, CATALOG.map((c) => c.model)));
    }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [onError, initial, random, tries]);

  const items = useMemo(() => planItems(draft), [draft]);
  const item = items.find((i) => i.id === selected) ?? null;
  const dirty = !!saved && !same(draft, saved);

  const commit = useCallback((next: PlanConfig) => { setPast((p) => [...p.slice(-99), draft]); setFuture([]); setDraft(next); }, [draft]);
  const undo = useCallback(() => { const prev = past.at(-1); if (!prev) return; setPast(past.slice(0, -1)); setFuture([draft, ...future]); setDraft(prev); }, [past, future, draft]);
  const redo = useCallback(() => { const next = future[0]; if (!next) return; setFuture(future.slice(1)); setPast([...past, draft]); setDraft(next); }, [past, future, draft]);

  // What a plan means for the guests is decided by the same code as in the game: a short wait after the last change, then it looks at every seat and machine.
  useEffect(() => {
    setCheck(null);
    const t = setTimeout(() => { const before = currentPlanConfig(); try { applyPlan(draft); setCheck(checkPlan()); } finally { applyPlan(before); } }, 450);
    return () => clearTimeout(t);
  }, [draft]);

  const place = useCallback((pose: PlanPose, model: string) => {
    if (!zoneOf(pose.x, pose.z)) { onError('Тут не можна ставити: це поза залою'); return; }
    const taken = new Set(draft.added.map((a) => a.id)), id = newId(taken);
    commit({ ...draft, added: [...draft.added, { id, model, ...pose }] }); setSelected(id);
  }, [draft, commit, onError]);
  const turn = useCallback((by: number) => {
    if (armed) { view.current?.turnGhost(by); return; }
    if (item) commit(withPose(draft, item.id, { x: item.x, z: item.z, yaw: item.yaw + by }));
  }, [armed, item, draft, commit]);
  const remove = useCallback(() => { if (item && !item.locked && !item.required) { commit(without(draft, item.id)); setSelected(null); } }, [item, draft, commit]);
  const copy = useCallback(() => { if (item && !item.locked) place({ x: item.x + 0.5, z: item.z + 0.5, yaw: item.yaw }, item.model); }, [item, place]);

  // The viewport is created once; it always calls the newest handlers through this ref.
  const act = useRef({ place, commit, draft, armed });
  act.current = { place, commit, draft, armed };
  useEffect(() => {
    if (!pack || !canvas.current) return;
    const v = new PlanView(canvas.current, pack, {
      onSelect: setSelected,
      onMove: (id, pose) => act.current.commit(withPose(act.current.draft, id, pose)),
      onPlace: (pose) => { if (act.current.armed) act.current.place(pose, act.current.armed); },
    });
    view.current = v;
    return () => { v.dispose(); view.current = null; };
  }, [pack]);
  useEffect(() => { view.current?.show(items, draft.doors, selected, check?.blocked ?? [], check?.outside ?? []); }, [items, draft.doors, selected, check, pack]);
  useEffect(() => { view.current?.arm(armed); }, [armed, pack]);
  useEffect(() => { view.current?.setMode(mode); }, [mode, pack]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea')) return;
      const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
      if (cmd && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (cmd && k === 'y') { e.preventDefault(); redo(); }
      else if (cmd && k === 'd') { e.preventDefault(); copy(); }
      else if (k === 'escape') { setArmed(null); setSelected(null); }
      else if (k === 'delete' || k === 'backspace') { e.preventDefault(); remove(); }
      else if (!cmd && k === 'r') turn(e.shiftKey ? -Math.PI / 2 : Math.PI / 2);
      else if (!cmd && k === 'q') turn(-Math.PI / 12);
      else if (!cmd && k === 'e') turn(Math.PI / 12);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [undo, redo, copy, remove, turn]);

  if (failed) return <div className="grid justify-items-start gap-2"><p role="alert" className="font-bold text-cherry">Не вдалося завантажити моделі.</p><button className="btn btn-primary" onClick={() => setTries((n) => n + 1)}>Спробувати ще раз</button></div>;
  if (!pack || !saved) return <p className="font-bold">Завантажую моделі та план…</p>;

  const baseModel = (id: string) => BASE.find((b) => b.id === id)?.model;
  const save = () => {
    setSaving(true); setNotice('');
    void onSave(draft).then((config) => { const c = sanitizePlan(config); setSaved(c); setDraft(c); setPast([]); setFuture([]); setNotice('Збережено. Зали з цим планом оновляться за кілька секунд.'); })
      .catch((e: Error) => onError(e.message)).finally(() => setSaving(false));
  };
  const restorable = draft.removed;
  const shown = CATALOG.filter((c) => !find.trim() || c.label.toLowerCase().includes(find.trim().toLowerCase()));
  const kinds = [...new Set(CATALOG.map((c) => c.kind))] as Kind[];
  const problems = check?.problems ?? [];

  return (
    <section className="grid gap-3">
      <h2 className="text-xl font-black">{title}</h2>
      <p className="text-sm font-bold text-wood/70">Без проходу до кожного місця й автомата план не збережеться. <span className="hidden lg:inline">R — повернути, Delete — прибрати, Ctrl+Z — скасувати, Alt — без сітки.</span></p>
      <div className="flex flex-wrap items-center gap-2">
        <button className="chip" aria-pressed={mode === 'plan'} onClick={() => setMode('plan')}>План зверху</button>
        <button className="chip" aria-pressed={mode === '3d'} onClick={() => setMode('3d')}>3D-вигляд</button>
        <span className="mx-1 hidden opacity-40 md:inline">|</span>
        {AREAS.map(([name, x, z, d]) => <button key={name} className="chip" onClick={() => view.current?.focus(x, z, d)}>{name}</button>)}
        <span className="flex w-full flex-wrap gap-2 lg:ml-auto lg:w-auto">
          <button className="btn btn-ghost" disabled={!past.length} onClick={undo}>Скасувати</button>
          <button className="btn btn-ghost" disabled={!future.length} onClick={redo}>Повернути</button>
          <button className="btn btn-ghost" onClick={() => { if (!dirty && same(draft, EMPTY_PLAN) || confirm('Замінити цей план випадковим інтер’єром? (Можна скасувати, збережеться лише після «Зберегти».)')) commit(randomPlan()); }}>Випадковий інтер’єр</button>
          <button className="btn btn-ghost" disabled={same(draft, EMPTY_PLAN)} onClick={() => { if (confirm('Скинути весь план до початкового вигляду? (Збережеться лише після «Зберегти».)')) commit(EMPTY_PLAN); }}>Скинути до оригіналу</button>
        </span>
      </div>
      <div className="grid gap-3 lg:grid-cols-[250px_1fr_280px]">
        <aside className="max-h-80 overflow-y-auto rounded-xl border border-wood/20 p-2 lg:max-h-[640px]" aria-label="Бібліотека">
          <input aria-label="Пошук у бібліотеці" placeholder="Пошук" className="field mb-2 w-full text-sm" value={find} onChange={(e) => setFind(e.target.value)} />
          {kinds.map((kind) => {
            const list = shown.filter((c) => c.kind === kind);
            return list.length > 0 && <div key={kind} className="mb-3"><h3 className="mb-1 text-xs font-black uppercase tracking-wide opacity-60">{KIND_NAMES[kind]}</h3>
              <div className="grid grid-cols-2 gap-1.5">{list.map((c) => (
                <button key={c.model} className="chip grid justify-items-center gap-0.5 p-1 text-xs leading-tight" aria-pressed={armed === c.model} onClick={() => { setArmed(armed === c.model ? null : c.model); setSelected(null); }}>
                  {thumbs[c.model] ? <img src={thumbs[c.model]} alt="" width={56} height={56} /> : <span className="grid h-14 w-14 place-items-center opacity-40">?</span>}
                  <span>{c.label}</span>
                </button>))}</div></div>;
          })}
        </aside>
        <div className="relative order-first min-w-0 lg:order-none">
          <canvas ref={canvas} className="h-[60vh] max-h-[560px] min-h-80 w-full touch-none rounded-xl border border-wood/20" aria-label="План зали" />
          {armed && <p className="pointer-events-none absolute left-3 top-3 rounded-lg bg-black/60 px-3 py-1 text-sm font-bold text-white">Ставимо: {label(armed)}. Клік — поставити, R — повернути, Esc — закінчити</p>}
        </div>
        <aside className="grid content-start gap-3">
          <div className="rounded-xl border border-wood/20 p-3" aria-label="Вибраний предмет">
            {item ? <div className="grid gap-2">
              <h3 className="font-black">{label(item.model)}{!item.base && ' (додано)'}</h3>
              {item.locked ? <p className="text-sm opacity-70">Закріплений: його не можна рухати.</p> : <>
                {CATALOG.filter((c) => sameKind(c.model, item.model)).length > 1 && <label className="grid gap-1 text-sm font-bold">Замінити на
                  <select className="field" value={item.model} onChange={(e) => commit(withModel(draft, item.id, e.target.value, baseModel(item.id)))}>
                    {CATALOG.filter((c) => sameKind(c.model, item.model)).map((c) => <option key={c.model} value={c.model}>{c.label}</option>)}
                  </select></label>}
                <div className="grid grid-cols-2 gap-2">{([['X, м', 'x'], ['Z, м', 'z']] as const).map(([name, k]) => (
                  <label key={k} className="grid gap-1 text-sm font-bold">{name}
                    <input className="field" type="number" step={0.1} value={Number(item[k].toFixed(2))} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) commit(withPose(draft, item.id, { x: item.x, z: item.z, yaw: item.yaw, [k]: v })); }} /></label>))}</div>
                <div className="flex flex-wrap gap-1.5">
                  {([['⟲ 90°', -Math.PI / 2], ['⟲ 15°', -Math.PI / 12], ['15° ⟳', Math.PI / 12], ['90° ⟳', Math.PI / 2]] as const).map(([t, by]) => <button key={t} className="chip" onClick={() => turn(by)}>{t}</button>)}
                </div>
                <div className="flex gap-2"><button className="btn btn-ghost" onClick={copy}>Дублювати</button>{item.required ? <p className="text-sm opacity-70">Обов’язковий: його можна переставити, але не прибрати.</p> : <button className="btn btn-ghost text-cherry" onClick={remove}>Прибрати</button>}</div>
              </>}
            </div> : <p className="text-sm opacity-70">Предметів у залі: {items.filter((i) => !i.locked && i.group !== 'street').length}, додано: {draft.added.length}.</p>}
          </div>
          <fieldset className="grid gap-2 rounded-xl border border-wood/20 p-3">
            <legend className="px-1 font-black">Двері</legend>
            {DOORWAYS.map((d) => (
              <label key={d.id} className="grid gap-1 text-sm font-bold">{d.label}
                <select className="field" value={draft.doors[d.id] ?? DEFAULT_DOORS[d.id] ?? 'open'} onFocus={() => { setMode('3d'); view.current?.focus((d.axis === 'x' ? (d.from + d.to) / 2 : d.at), (d.axis === 'x' ? d.at : (d.from + d.to) / 2), 7); }}
                  onChange={(e) => { const doors = { ...draft.doors }, m = e.target.value as DoorMaterial; doors[d.id] = m; commit({ ...draft, doors }); }}>
                  {DOOR_MATERIALS.map((m) => <option key={m} value={m}>{DOOR_NAMES[m]}</option>)}
                </select></label>))}
            <p className="text-xs opacity-70">Двері не перекривають прохід.</p>
          </fieldset>
          {restorable.length > 0 && <fieldset className="grid gap-1 rounded-xl border border-wood/20 p-3"><legend className="px-1 font-black">Прибране</legend>
            {restorable.map((id) => <button key={id} className="chip justify-start text-left text-xs" onClick={() => commit({ ...draft, removed: draft.removed.filter((x) => x !== id) })}>Повернути: {label(id.split('@')[0])}</button>)}</fieldset>}
        </aside>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" disabled={!dirty || saving || !check || problems.length > 0} onClick={save}>{saving ? 'Зберігаю…' : 'Зберегти й застосувати'}</button>
        {!check && <span className="text-sm font-bold opacity-70">Перевіряю проходи…</span>}
        {problems.map((p) => <span key={p} role="alert" className="text-sm font-bold text-cherry">{p}. Місце позначено червоним на плані.</span>)}
        {check && !problems.length && dirty && <span className="text-sm font-bold text-emerald-800">Проходи вільні, можна зберігати.</span>}
        {notice && <span role="status" className="text-sm font-bold text-emerald-800">{notice}</span>}
      </div>
    </section>
  );
}
