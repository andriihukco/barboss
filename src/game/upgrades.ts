/**
 * Smoking things can be upgraded three times, each level a rarer design. Looks only: an upgrade never changes how anything works.
 * Money and levels are decided on the server (052_gear_upgrades.sql); the prices here only show what it will ask.
 */
export const UPGRADABLE = ['heater', 'vape', 'lighter', 'lighter-clip', 'lighter-petrol', 'cigcase'] as const;
export type Upgradable = (typeof UPGRADABLE)[number];
/** item -> level 1..3; absent means the plain thing. */
export type Gear = Partial<Record<Upgradable, number>>;
export const MAX_LEVEL = 3;
/** The design of each level, the same for every thing. */
export const DESIGNS = ['Звичайний', 'Малахіт', 'Нічне небо', 'Золото'] as const;
/** `cigcase` is the design of the cigarette pack: cigarettes run out, the design stays. Its price is counted from a full pack. */
export const CIGCASE_BASE = 120;
export const UPGRADE_NAME: Record<Upgradable, string> = { heater: 'Нагрівач «Жар»', vape: 'Вейп «Хмара»', lighter: 'Запальничка', 'lighter-clip': 'Кліпер-запальничка', 'lighter-petrol': 'Бензинова запальничка', cigcase: 'Пачка цигарок' };
/** What the next level costs, as a part of what the thing itself costs. */
const SHARE = [0.5, 1, 2];

export const isUpgradable = (id: string): id is Upgradable => (UPGRADABLE as readonly string[]).includes(id);
export const levelOf = (gear: Gear | undefined, id: string): number => (isUpgradable(id) ? gear?.[id] ?? 0 : 0);
/** The price of going to `level` (1..3) for a thing that costs `base`. */
export const upgradePrice = (base: number, level: number): number => Math.round(base * SHARE[level - 1]);

/** Levels also arrive from other players, so every one is checked. Undefined when there is nothing to show. */
export function sanitizeGear(raw: unknown): Gear | undefined {
  if (typeof raw !== 'object' || !raw) return undefined;
  const out: Gear = {};
  for (const id of UPGRADABLE) { const n = (raw as Record<string, unknown>)[id]; if (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_LEVEL) out[id] = n as number; }
  return Object.keys(out).length ? out : undefined;
}
