import { useEffect, useState } from 'react';
import { FURNITURE_SLOTS, type CustomFloor, type FloorTexture, type InteriorConfig, type Wallpaper } from '../game/interior-style';
import { api } from './api';

const FLOOR_NAMES: Record<CustomFloor, string> = { upper: 'Верхній поверх', basement: 'Підвал' };
const WALLPAPER_NAMES: Record<Wallpaper, string> = { plain: 'Однотонні', stripe: 'Вертикальні смуги', diamond: 'Ромби', panel: 'Панелі' };
const FLOOR_TEXTURE_NAMES: Record<FloorTexture, string> = { flagstone: 'Кам’яна плитка', oak: 'Дерев’яні дошки', checker: 'Шахова плитка' };

const pickOf = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const hex = (h: number, s: number, l: number): string => {
  const a = s * Math.min(l, 1 - l), f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
};
/** A colour scheme that goes together: walls, trim and ceiling share one hue, so a random room still looks designed. */
const randomStyle = () => { const h = Math.random() * 360; return { wall: hex(h, 0.35, 0.55), trim: hex(h, 0.3, 0.3), ceiling: hex(h, 0.2, 0.85), wallpaper: pickOf(Object.keys(WALLPAPER_NAMES) as Wallpaper[]), floorTexture: pickOf(Object.keys(FLOOR_TEXTURE_NAMES) as FloorTexture[]) }; };

export function InteriorEditor({ onError }: { onError: (message: string) => void }) {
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
      <div className="flex flex-wrap gap-2">{(['upper', 'basement'] as const).map((id) => <button key={id} className="chip" aria-pressed={floor === id} onClick={() => setFloor(id)}>{FLOOR_NAMES[id]}</button>)}
        <button className="btn btn-ghost ml-auto" onClick={() => updateStyle(randomStyle())}>🎲 Випадкові кольори й оздоблення</button></div>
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

