import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_LAYOUTS } from '../game/floor-designs';
import { layoutProblems, type FloorLayout } from '../game/floor-layout';
import type { CustomFloor, InteriorConfig } from '../game/interior-style';
import { FloorEditor } from '../ui/FloorEditor';
import { api } from './api';

const FLOOR_NAMES: Record<CustomFloor, string> = { upper: 'Верхній поверх', basement: 'Підвал' };

export function InteriorEditor({ onError }: { onError: (message: string) => void }) {
  const [draft, setDraft] = useState<InteriorConfig | null>(null), [saved, setSaved] = useState<InteriorConfig | null>(null);
  const [floor, setFloor] = useState<CustomFloor>('upper'), [saving, setSaving] = useState(false), [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    void api.interior().then((config) => { if (active) { setDraft(config); setSaved(config); } }).catch((e: Error) => { if (active) onError(e.message); });
    return () => { active = false; };
  }, [onError]);
  const problems = useMemo(() => (draft ? (['upper', 'basement'] as const).flatMap((id) => layoutProblems(id, draft.layouts[id]).map((p) => `${FLOOR_NAMES[id]}: ${p}`)) : []), [draft]);
  if (!draft || !saved) return <p className="font-bold">Завантажую налаштування інтер’єру…</p>;

  const style = draft.floors[floor], layout = draft.layouts[floor], dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const updateStyle = (patch: Partial<typeof style>) => setDraft({ ...draft, floors: { ...draft.floors, [floor]: { ...style, ...patch } } });
  const updateLayout = (next: FloorLayout) => { setNotice(''); setDraft({ ...draft, layouts: { ...draft.layouts, [floor]: next } }); };
  const save = () => {
    setSaving(true); setNotice('');
    void api.setInterior(draft).then((config) => {
      setDraft(config); setSaved(config); setNotice('Зміни збережено й застосовано в активних залах.');
    }).catch((e: Error) => onError(e.message)).finally(() => setSaving(false));
  };

  return (
    <section className="grid gap-4">
      <p className="text-sm font-bold text-wood/70">Зміни діють у всіх залах. Сходи й вхід до них змінити не можна.</p>
      <div className="flex flex-wrap gap-2">{(['upper', 'basement'] as const).map((id) => <button key={id} className="chip" aria-pressed={floor === id} onClick={() => setFloor(id)}>{FLOOR_NAMES[id]}</button>)}</div>
      <FloorEditor floor={floor} title={FLOOR_NAMES[floor]} layout={layout} style={style} onLayout={updateLayout} onStyle={updateStyle} reset={DEFAULT_LAYOUTS[floor]} />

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
