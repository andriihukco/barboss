/** The raid workbench: three upgrades of three levels, bought with scrap kept from raids that were left alive. The prices are also in migration 056 (a test keeps them equal). */
export type BenchItem = 'pistol' | 'armor' | 'reload';
export const BENCH_ITEMS: BenchItem[] = ['pistol', 'armor', 'reload'];
export const BENCH_MAX = 3;
/** Scrap for level 1, 2 and 3. */
export const BENCH_COST: Record<BenchItem, [number, number, number]> = { pistol: [40, 90, 180], armor: [30, 70, 140], reload: [25, 60, 120] };
export const BENCH_NAME: Record<BenchItem, string> = { pistol: 'Пістолет', armor: 'Броня', reload: 'Перезарядка' };
/** What a level does, in words, for the button. */
export const BENCH_TEXT: Record<BenchItem, string> = { pistol: 'шкода +2 і обойма +2 за рівень', armor: 'отримана шкода −10 % за рівень', reload: 'перезарядка швидша на 15 % за рівень' };
/** How rare a level is: 0 nothing yet, then common, rare and epic. The name always goes with the colour. */
export const BENCH_TIER = ['Немає', 'Звичайний', 'Рідкісний', 'Епічний'] as const;
export type RaidGear = Record<BenchItem, number>;
export const NO_GEAR: RaidGear = { pistol: 0, armor: 0, reload: 0 };

/** Gear as the database stores it, made safe: only the known items, whole levels from 0 to 3. */
export function sanitizeRaidGear(raw: unknown): RaidGear {
  const out = { ...NO_GEAR };
  if (raw && typeof raw === 'object') for (const k of BENCH_ITEMS) { const v = Number((raw as Record<string, unknown>)[k]); out[k] = Number.isInteger(v) ? Math.max(0, Math.min(BENCH_MAX, v)) : 0; }
  return out;
}
/** What the levels change in a raid. */
export const pistolDamage = (level: number): number => 2 * level;
export const pistolMag = (level: number): number => 2 * level;
/** Damage taken is scaled by this, never below 1 point. */
export const armorTaken = (level: number): number => 1 - 0.1 * level;
export const reloadTime = (level: number): number => 1 - 0.15 * level;
