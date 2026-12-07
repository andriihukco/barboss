import type { CSSProperties } from 'react';
import { Poly, type PolyName } from './Icons';

/**
 * One volume: picture, name, the level in words, and an iOS-style slider. Zero reads «вимкнено», so the state never rests on the fill alone.
 * `tone` follows the surface: dark glass in the phone, light in a card.
 */
export function Volume({ icon, label, value, onChange, disabled = false, tone = 'dark' }: { icon: PolyName; label: string; value: number; onChange: (v: number) => void; disabled?: boolean; tone?: 'dark' | 'light' }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100), said = disabled ? 'вимкнено' : pct === 0 ? 'вимкнено' : `${pct}%`;
  return (
    <label className={`vol vol-${tone}`} data-off={disabled || pct === 0}>
      <Poly name={icon} size={28} />
      <span className="vol-name">{label}</span>
      <output className="vol-val" aria-hidden>{said}</output>
      <input type="range" min={0} max={100} step={5} value={pct} disabled={disabled} aria-label={label} aria-valuetext={said}
        style={{ '--v': `${pct}%` } as CSSProperties} onChange={(e) => onChange(Number(e.currentTarget.value) / 100)} />
    </label>
  );
}
