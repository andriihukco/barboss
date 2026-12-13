import type { KeyboardEvent } from 'react';
import type { Setting } from '../game/games';
import './gamesettings.css';

/**
 * The choices of a game, the same everywhere: a group of buttons for each setting, arrows move inside a group, and a key puts every choice back to its default.
 * `tone` is the skin: `dark` on the launcher, `light` on a panel. `readOnly` is for people who may see the choices but not change them.
 */
export function GameSettings({ settings, value, onChange, tone = 'light', readOnly }: { settings: Setting[]; value: Record<string, string>; onChange: (id: string, v: string) => void; tone?: 'dark' | 'light'; readOnly?: boolean }) {
  if (!settings.length) return null;
  const now = (s: Setting) => value[s.id] ?? s.values[0][0], changed = settings.filter((s) => now(s) !== s.values[0][0]);
  // Like a native radio group: arrows choose and move on, and only the chosen one is a stop for Tab.
  const arrow = (s: Setting, e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const group = e.currentTarget; // the event is reused once the handler is done
    const at = s.values.findIndex(([v]) => v === now(s)), next = s.values[(at + step + s.values.length) % s.values.length][0];
    onChange(s.id, next);
    requestAnimationFrame(() => group.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus());
  };
  if (readOnly) return <div className="party-settings">{settings.map((s) => <p key={s.id} className="text-sm">{s.title}: <b>{s.values.find(([v]) => v === now(s))?.[1]}</b></p>)}</div>;
  return (
    <div className={tone === 'light' ? 'party-settings' : 'game-settings-dark'}>
      {settings.map((s) => (
        <fieldset key={s.id} className="setting">
          <legend>{s.title}</legend>
          <div role="radiogroup" aria-label={s.title} onKeyDown={(e) => arrow(s, e)}>
            {s.values.map(([v, label]) => <button key={v} type="button" role="radio" aria-checked={v === now(s)} tabIndex={v === now(s) ? 0 : -1} onClick={() => onChange(s.id, v)}>{label}</button>)}
          </div>
        </fieldset>
      ))}
      {changed.length > 0 && <button type="button" className="btn btn-ghost setting-reset" onClick={() => changed.forEach((s) => onChange(s.id, s.values[0][0]))}>Типові налаштування</button>}
    </div>
  );
}
