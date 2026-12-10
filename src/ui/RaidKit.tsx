import type { ReactNode } from 'react';
import { RaidIcon, type RaidIconName } from './RaidIcons';
import './raid.css';

/** A raid button in the menu skin («btn»: cream, or cherry for the main action): an icon, an optional label, 44 px at least. A button with no visible label needs `aria`. */
export function IconButton({ icon, label, aria, onClick, disabled, busy, tone = 'plain', keyHint }: {
  icon: RaidIconName; label?: string; /** The accessible name when there is no visible label, or when it needs more words. */ aria?: string;
  onClick: () => void; disabled?: boolean; /** Waiting for the server: the press is taken, a second one is not. */ busy?: boolean; tone?: 'plain' | 'primary' | 'danger'; keyHint?: string;
}) {
  return (
    <button type="button" className={`btn rk-btn ${tone === 'primary' ? 'btn-primary' : 'btn-ghost'}${tone === 'danger' ? ' rk-danger' : ''}`} onClick={onClick} disabled={disabled || busy} aria-busy={busy || undefined} aria-label={aria} aria-keyshortcuts={keyHint}>
      <span className="rk-ico">{busy ? <span className="rk-spin" aria-hidden="true" /> : <RaidIcon name={icon} size={24} />}</span>
      {label && <span>{label}</span>}
      {keyHint && <kbd>{keyHint}</kbd>}
    </button>
  );
}

/** A meter: health, armour, progress. The number is always written, so the colour is never the only signal. */
export function Bar({ value, max, icon, label, tone = 'hp', low, unit = '' }: { value: number; max: number; icon?: RaidIconName; label: string; unit?: string; tone?: 'hp' | 'armor' | 'exit'; low?: boolean }) {
  const part = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className={`rk-bar rk-bar-${tone}${low ? ' is-low' : ''}`} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      {icon && <RaidIcon name={icon} size={20} />}
      <span className="rk-track"><span className="rk-fill" style={{ transform: `scaleX(${part})` }} /></span>
      <b>{Math.round(value)}{unit}</b>
    </div>
  );
}

/** A small read-out: an icon and a value (time, scrap, kills). */
export function Chip({ icon, children, label }: { icon: RaidIconName; children: ReactNode; label: string }) {
  return <span className="rk-chip" role="group" aria-label={label}><RaidIcon name={icon} size={20} /><b>{children}</b></span>;
}

/** A slot on the bottom row of the raid HUD, like the menu's keys: an icon, a value, a short note, the key. Every state is written in words as well as shown: busy says why, disabled says what is missing. */
export function Slot({ icon, label, value, note, keyHint, onClick, disabled, busy, needed }: {
  icon: RaidIconName; /** The accessible name, with the count and the reason when disabled. */ label: string; value?: ReactNode; note?: string;
  keyHint?: string; onClick: () => void; disabled?: boolean; busy?: boolean; /** The slot is what the player should press now (an empty magazine). */ needed?: boolean;
}) {
  return (
    <button type="button" className={`hud-key rk-slot${needed ? ' is-needed' : ''}`} onClick={onClick} disabled={disabled || busy} aria-busy={busy || undefined} aria-label={label} aria-keyshortcuts={keyHint}>
      {keyHint && <kbd aria-hidden="true">{keyHint}</kbd>}
      {busy ? <span className="rk-spin" aria-hidden="true" /> : <RaidIcon name={icon} size={30} />}
      {value !== undefined && <b>{value}</b>}
      {note && <small>{note}</small>}
    </button>
  );
}

export interface FeedItem { id: string; killer?: string; victim: string; by: 'pistol' | 'shotgun' | 'bomb' | 'storm' | 'monster'; /** The player was the killer or the victim. */ you?: boolean }
/** The last few falls in the raid, newest at the bottom: «killer [weapon] victim» (the storm and monsters have no killer: «[storm] victim»). The player's own rows are ringed and also say «ви». */
export function KillFeed({ items }: { items: FeedItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="raid-feed" aria-label="Хто кого збив">
      {items.slice(-4).map((x) => <li key={x.id} className={x.you ? 'is-you' : undefined}>{x.killer && <b>{x.killer}</b>}<RaidIcon name={x.by === 'monster' ? 'skull' : x.by} size={20} /><b>{x.victim}</b>{x.you && <small>ви</small>}</li>)}
    </ul>
  );
}
