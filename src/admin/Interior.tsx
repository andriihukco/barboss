import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_LAYOUTS } from '../game/floor-designs';
import { CELL, COLS, ROWS, X0, Z0, buildPlan, knownModel, layoutProblems, linkKey, sizeOf, type FloorId, type FloorLayout, type LayoutProp, type Link, type Side } from '../game/floor-layout';
import type { CustomFloor, FloorTexture, InteriorConfig, Wallpaper } from '../game/interior-style';
import { CATALOG, KIND_NAMES, type Kind } from '../game/plan-types';
import { api } from './api';

const FLOOR_NAMES: Record<CustomFloor, string> = { upper: 'Верхній поверх', basement: 'Підвал' };
const WALLPAPER_NAMES: Record<Wallpaper, string> = { plain: 'Однотонні', stripe: 'Вертикальні смуги', diamond: 'Ромби', panel: 'Панелі' };
const FLOOR_TEXTURE_NAMES: Record<FloorTexture, string> = { flagstone: 'Кам’яна плитка', oak: 'Дерев’яні дошки', checker: 'Шахова плитка' };
const SIDE_NAMES: Record<Side, string> = { n: 'Північна стіна', e: 'Східна стіна', s: 'Південна стіна', w: 'Західна стіна', c: 'Центр клітинки' };
const EDGE_NAMES: Record<'n' | 'e' | 's' | 'w', string> = { n: 'Північ', e: 'Схід', s: 'Південь', w: 'Захід' };
const LINK_NAMES = { wall: 'Стіна', door: 'Двері', open: 'Без стіни' } as const;
const MODELS = [...CATALOG.filter((item) => knownModel(item.model)).map((item) => ({ model: item.model, label: item.label, kind: item.kind })), { model: 'back-shelf', label: 'Настінна полиця', kind: 'storage' as Kind }];
const KIND_ORDER = Object.keys(KIND_NAMES) as Kind[];
const labelOf = (model: string) => MODELS.find((item) => item.model === model)?.label ?? model;

const pickOf = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const hex = (h: number, s: number, l: number): string => {
  const a = s * Math.min(l, 1 - l), f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
};
/** A colour scheme that goes together: walls, trim and ceiling share one hue, so a random room still looks designed. */
const randomStyle = () => { const h = Math.random() * 360; return { wall: hex(h, 0.35, 0.55), trim: hex(h, 0.3, 0.3), ceiling: hex(h, 0.2, 0.85), wallpaper: pickOf(Object.keys(WALLPAPER_NAMES) as Wallpaper[]), floorTexture: pickOf(Object.keys(FLOOR_TEXTURE_NAMES) as FloorTexture[]) }; };

/** The wall between a cell and its neighbour on one side, as the key `links` uses; null on the outer wall. */
function edgeKey(col: number, row: number, side: 'n' | 'e' | 's' | 'w'): string | null {
  if (side === 'e') return col < COLS - 1 ? linkKey(col, row, 'e') : null;
  if (side === 's') return row < ROWS - 1 ? linkKey(col, row, 's') : null;
  if (side === 'w') return col > 0 ? linkKey(col - 1, row, 'e') : null;
  return row > 0 ? linkKey(col, row - 1, 's') : null;
}
const NEXT: Record<'wall' | Link, 'wall' | Link> = { wall: 'door', door: 'open', open: 'wall' };

const PX = 64, PAD = 28;
/** The plan of one floor as a picture: walls, doorways, furniture where it really stands. Click a cell to pick it, click a wall to change it. */
function PlanPicture({ floor, layout, cell, onCell, onEdge }: { floor: FloorId; layout: FloorLayout; cell: [number, number]; onCell: (c: [number, number]) => void; onEdge: (key: string) => void }) {
  const plan = useMemo(() => buildPlan(floor, layout), [floor, layout]);
  const sx = (x: number) => PAD + ((x - X0) / CELL) * PX, sz = (z: number) => PAD + 16 + ((z - Z0) / CELL) * PX;
  const w = PAD * 2 + COLS * PX, h = PAD * 2 + 16 + ROWS * PX;
  const edges: React.ReactElement[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const side of ['e', 's'] as const) {
    const key = edgeKey(c, r, side);
    if (!key) continue;
    const kind: 'wall' | Link = layout.links[key] ?? 'wall', x1 = sx(X0 + (c + (side === 'e' ? 1 : 0)) * CELL), y1 = sz(Z0 + (r + (side === 's' ? 1 : 0)) * CELL), x2 = side === 'e' ? x1 : x1 + PX, y2 = side === 'e' ? y1 + PX : y1;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, along = side === 'e' ? [0, 1] : [1, 0], gap = PX * 0.2;
    edges.push(<g key={key} onClick={() => onEdge(key)} style={{ cursor: 'pointer' }}>
      <title>{`${LINK_NAMES[kind]}: натисніть, щоб змінити`}</title>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={kind === 'open' ? '#b9a98a' : '#3b2a1c'} strokeWidth={kind === 'open' ? 1 : 4} strokeDasharray={kind === 'open' ? '3 4' : undefined} />
      {kind === 'door' && <line x1={mx - along[0] * gap} y1={my - along[1] * gap} x2={mx + along[0] * gap} y2={my + along[1] * gap} stroke="#e8c36a" strokeWidth={6} />}
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={14} />
    </g>);
  }
  return (
    <svg role="img" aria-label={`План: ${FLOOR_NAMES[floor]}`} viewBox={`0 0 ${w} ${h}`} className="w-full max-w-[560px] rounded-xl border border-wood/20 bg-white">
      <text x={sx(0)} y={14} textAnchor="middle" fontSize={11} fontWeight={700} fill="#6a5a45">↓ від сходів</text>
      {Array.from({ length: COLS * ROWS }, (_, i) => {
        const c = i % COLS, r = Math.floor(i / COLS), on = cell[0] === c && cell[1] === r, name = layout.names[`${c},${r}`];
        return <g key={i} onClick={() => onCell([c, r])} style={{ cursor: 'pointer' }}>
          <rect x={sx(X0 + c * CELL)} y={sz(Z0 + r * CELL)} width={PX} height={PX} fill={on ? '#fff0b8' : '#f6efe2'} stroke="#e4d9c4" />
          {name && <text x={sx(X0 + c * CELL) + PX / 2} y={sz(Z0 + r * CELL) + 11} textAnchor="middle" fontSize={9} fontWeight={800} fill="#4a3a2a">{name.length > 14 ? `${name.slice(0, 13)}…` : name}</text>}
        </g>;
      })}
      {plan.props.map((p) => {
        const mine = layout.props.find((x) => x.id === p.id)!, on = mine.col === cell[0] && mine.row === cell[1];
        return <g key={p.id} onClick={() => onCell([mine.col, mine.row])} style={{ cursor: 'pointer' }}><title>{labelOf(p.model)}</title>
          <rect x={sx(p.x - p.w / 2)} y={sz(p.z - p.d / 2)} width={(p.w / CELL) * PX} height={(p.d / CELL) * PX} rx={2} fill={p.blocks ? (on ? '#d98a2b' : '#9a7b55') : '#c9b9e0'} fillOpacity={p.blocks ? 0.9 : 0.55} stroke={on ? '#7a3d00' : '#5f4a31'} strokeWidth={on ? 1.5 : 0.7} /></g>;
      })}
      {edges}
      <rect x={sx(X0)} y={sz(Z0)} width={COLS * PX} height={ROWS * PX} fill="none" stroke="#3b2a1c" strokeWidth={5} pointerEvents="none" />
    </svg>
  );
}

export function InteriorEditor({ onError }: { onError: (message: string) => void }) {
  const [draft, setDraft] = useState<InteriorConfig | null>(null), [saved, setSaved] = useState<InteriorConfig | null>(null);
  const [floor, setFloor] = useState<CustomFloor>('upper'), [saving, setSaving] = useState(false), [notice, setNotice] = useState(''), [cell, setCell] = useState<[number, number]>([3, 1]);
  useEffect(() => {
    let active = true;
    void api.interior().then((config) => { if (active) { setDraft(config); setSaved(config); } }).catch((e: Error) => { if (active) onError(e.message); });
    return () => { active = false; };
  }, [onError]);
  const problems = useMemo(() => (draft ? (['upper', 'basement'] as const).flatMap((id) => layoutProblems(id, draft.layouts[id]).map((p) => `${FLOOR_NAMES[id]}: ${p}`)) : []), [draft]);
  if (!draft || !saved) return <p className="font-bold">Завантажую налаштування інтер’єру…</p>;

  const style = draft.floors[floor], layout = draft.layouts[floor], dirty = JSON.stringify(draft) !== JSON.stringify(saved), [col, row] = cell, key = `${col},${row}`;
  const updateStyle = (patch: Partial<typeof style>) => setDraft({ ...draft, floors: { ...draft.floors, [floor]: { ...style, ...patch } } });
  const updateLayout = (next: FloorLayout) => { setNotice(''); setDraft({ ...draft, layouts: { ...draft.layouts, [floor]: next } }); };
  const setLink = (k: string, to: 'wall' | Link) => { const links = { ...layout.links }; if (to === 'wall') delete links[k]; else links[k] = to; updateLayout({ ...layout, links }); };
  const setName = (text: string) => { const names = { ...layout.names }; if (text.trim()) names[key] = text.slice(0, 28); else delete names[key]; updateLayout({ ...layout, names }); };
  const here = layout.props.filter((p) => p.col === col && p.row === row);
  const setProp = (id: string, patch: Partial<LayoutProp>) => updateLayout({ ...layout, props: layout.props.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const addProp = () => updateLayout({ ...layout, props: [...layout.props, { id: `n${Date.now().toString(36)}${Math.floor(Math.random() * 36).toString(36)}`, model: 'armchair', col, row, side: 'c', shift: 0, inward: 0, turn: 0 }] });
  const removeProp = (id: string) => updateLayout({ ...layout, props: layout.props.filter((p) => p.id !== id) });
  const save = () => {
    setSaving(true); setNotice('');
    void api.setInterior(draft).then((config) => {
      setDraft(config); setSaved(config); setNotice('Зміни збережено й застосовано в активних залах.');
    }).catch((e: Error) => onError(e.message)).finally(() => setSaving(false));
  };

  return (
    <section className="grid gap-4">
      <p className="text-sm font-bold text-wood/70">Зміни застосовуються до всіх залів і зберігаються для наступних запусків. Плани поверхів можна перемальовувати: стіни, двері, назви кімнат і меблі. Сходи та вхід до них (у середині північної стіни) не змінюються.</p>
      <div className="flex flex-wrap gap-2">{(['upper', 'basement'] as const).map((id) => <button key={id} className="chip" aria-pressed={floor === id} onClick={() => setFloor(id)}>{FLOOR_NAMES[id]}</button>)}
        <button className="btn btn-ghost ml-auto" onClick={() => updateStyle(randomStyle())}>🎲 Випадкові кольори й оздоблення</button></div>
      <fieldset className="grid gap-3 rounded-xl border border-wood/20 p-3 md:grid-cols-2">
        <legend className="px-1 font-black">Оздоблення — {FLOOR_NAMES[floor]}</legend>
        {([['Колір стін', 'wall'], ['Колір оздоблення', 'trim'], ['Колір стелі', 'ceiling']] as const).map(([label, k]) => (
          <label key={k} className="flex items-center justify-between gap-3 text-sm font-bold">{label}<input aria-label={label} type="color" className="h-10 w-14 cursor-pointer rounded" value={style[k]} onChange={(e) => updateStyle({ [k]: e.target.value })} /></label>
        ))}
        <label className="grid gap-1 text-sm font-bold">Шпалери
          <select className="field" value={style.wallpaper} onChange={(e) => updateStyle({ wallpaper: e.target.value as Wallpaper })}>{(Object.keys(WALLPAPER_NAMES) as Wallpaper[]).map((id) => <option key={id} value={id}>{WALLPAPER_NAMES[id]}</option>)}</select>
        </label>
        <label className="grid gap-1 text-sm font-bold">Підлога
          <select className="field" value={style.floorTexture} onChange={(e) => updateStyle({ floorTexture: e.target.value as FloorTexture })}>{(Object.keys(FLOOR_TEXTURE_NAMES) as FloorTexture[]).map((id) => <option key={id} value={id}>{FLOOR_TEXTURE_NAMES[id]}</option>)}</select>
        </label>
      </fieldset>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,560px)_1fr]">
        <div className="grid content-start gap-2">
          <h2 className="font-black">План — {FLOOR_NAMES[floor]}</h2>
          <PlanPicture floor={floor} layout={layout} cell={cell} onCell={setCell} onEdge={(k) => setLink(k, NEXT[layout.links[k] ?? 'wall'])} />
          <p className="text-xs font-bold text-wood/70">Натисніть клітинку, щоб її вибрати. Натисніть стіну між клітинками: стіна → двері → без стіни. Клітинки без стіни між ними стають однією великою кімнатою.</p>
          <button className="btn btn-ghost w-fit" onClick={() => updateLayout(DEFAULT_LAYOUTS[floor])}>Скинути план поверху до типового</button>
        </div>
        <fieldset className="grid content-start gap-3 rounded-xl border border-wood/20 p-3">
          <legend className="px-1 font-black">Клітинка {col + 1}:{row + 1}</legend>
          <label className="grid gap-1 text-sm font-bold">Назва кімнати на табличці (порожньо — без таблички)
            <input className="field" maxLength={28} value={layout.names[key] ?? ''} onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(['n', 'e', 's', 'w'] as const).map((side) => { const k = edgeKey(col, row, side); return (
              <label key={side} className="grid gap-1 text-sm font-bold">{EDGE_NAMES[side]}
                <select className="field" disabled={!k} aria-label={`${EDGE_NAMES[side]}: що між клітинками`} value={k ? (layout.links[k] ?? 'wall') : 'wall'} onChange={(e) => k && setLink(k, e.target.value as 'wall' | Link)}>
                  {(Object.keys(LINK_NAMES) as (keyof typeof LINK_NAMES)[]).map((id) => <option key={id} value={id}>{LINK_NAMES[id]}</option>)}
                </select>
              </label>); })}
          </div>
          <h3 className="font-extrabold">Меблі в клітинці ({here.length})</h3>
          {here.length === 0 && <p className="text-sm font-bold text-wood/70">Тут порожньо.</p>}
          {here.map((p) => {
            const [pw, pd] = sizeOf(p.model);
            return <div key={p.id} className="grid gap-2 rounded-lg border border-wood/15 p-2">
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <select className="field" aria-label="Модель" value={p.model} onChange={(e) => setProp(p.id, { model: e.target.value })}>
                  {KIND_ORDER.map((kind) => <optgroup key={kind} label={KIND_NAMES[kind]}>{MODELS.filter((m) => m.kind === kind).map((m) => <option key={m.model} value={m.model}>{m.label}</option>)}</optgroup>)}
                </select>
                <button className="btn btn-ghost" onClick={() => removeProp(p.id)}>Прибрати</button>
              </div>
              <label className="grid gap-1 text-xs font-bold">Де стоїть ({pw}×{pd} м)
                <select className="field" value={p.side} onChange={(e) => setProp(p.id, { side: e.target.value as Side, shift: 0, inward: 0 })}>{(Object.keys(SIDE_NAMES) as Side[]).map((s) => <option key={s} value={s}>{SIDE_NAMES[s]}</option>)}</select>
              </label>
              <label className="grid gap-1 text-xs font-bold">{p.side === 'c' ? 'Ліворуч — праворуч' : 'Вздовж стіни'}: {p.shift} м
                <input type="range" min={-1.5} max={1.5} step={0.1} value={p.shift} onChange={(e) => setProp(p.id, { shift: Number(e.target.value) })} /></label>
              <label className="grid gap-1 text-xs font-bold">{p.side === 'c' ? 'Північ — південь' : 'Відступ від стіни'}: {p.inward} м
                <input type="range" min={-1.5} max={1.5} step={0.1} value={p.inward} onChange={(e) => setProp(p.id, { inward: Number(e.target.value) })} /></label>
              {p.side === 'c' && <label className="grid gap-1 text-xs font-bold">Поворот
                <select className="field" value={p.turn} onChange={(e) => setProp(p.id, { turn: Number(e.target.value) })}>{[0, 1, 2, 3].map((t) => <option key={t} value={t}>{t * 90}°</option>)}</select></label>}
            </div>;
          })}
          <button className="btn btn-ghost w-fit" onClick={addProp}>Додати меблі в клітинку</button>
        </fieldset>
      </div>

      {problems.length > 0 && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-bold text-red-900">
        <p className="mb-1 font-black">Не можна зберегти, поки це не виправлено:</p>
        <ul className="list-disc pl-5">{problems.slice(0, 8).map((p) => <li key={p}>{p}</li>)}</ul>
        {problems.length > 8 && <p className="mt-1">…і ще {problems.length - 8}</p>}
      </div>}
      {notice && <p role="status" className="font-bold text-emerald-800">{notice}</p>}
      <button className="btn btn-primary w-fit" disabled={!dirty || saving || problems.length > 0} onClick={save}>{saving ? 'Зберігаю…' : 'Зберегти й застосувати'}</button>
    </section>
  );
}
