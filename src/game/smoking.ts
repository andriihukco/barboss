/**
 * What can be smoked and what lights it. Money and stock are decided on the server (048_smoke_kit.sql): a refill is only sold to whoever
 * owns its device, and `light_up` takes one refill out of the pocket. Matches are free, so nobody loses smoking; a bought lighter replaces them.
 */

/** Cigarettes, the tobacco heater's sticks, the vape's liquid. */
export type Smokable = 'cig' | 'stick' | 'vape';
/** What lights a cigarette, from the free matches to the petrol lighter. */
export type Lighter = 'matches' | 'lighter' | 'lighter-clip' | 'lighter-petrol';

/** Bought lighters, best first: the one the player picked is used if they still have it, else the best one owned. */
const BOUGHT: Lighter[] = ['lighter-petrol', 'lighter-clip', 'lighter'];
export const isLighter = (id: string): id is Lighter => id === 'matches' || (BOUGHT as string[]).includes(id);
export const lighterOf = (bag: Record<string, number>, picked: Lighter | null = null): Lighter =>
  picked === 'matches' ? 'matches' : picked && (bag[picked] ?? 0) > 0 ? picked : BOUGHT.find((l) => (bag[l] ?? 0) > 0) ?? 'matches';
/** What the lighter is called on the button that takes it. */
export const LIGHTER_NAME: Record<Lighter, string> = { matches: 'сірники', lighter: 'запальничку', 'lighter-clip': 'кліпер', 'lighter-petrol': 'бензинову' };

/**
 * A drag: tapped, it is a short puff (about 1.5 s, PUFF in models/gesture.ts). Held, it goes on: every second past `long` costs the
 * lungs `perSecond` more and burns `burn` more of it, and at `cough` seconds (less on weak lungs) the player coughs for `coughFor` seconds.
 */
export const DRAW = { tap: 1.5, tapHurts: 1.5, long: 1.5, perSecond: 2.5, burn: 0.06, cough: 3, coughFor: 1.6, coughHurts: 3 } as const;
/** Seconds a held drag lasts before the cough: weak lungs give out sooner. */
export const coughAt = (lungs: number): number => (lungs < 30 ? DRAW.cough / 2 : DRAW.cough);
/** What a drag held `held` seconds costs the lungs, on top of a tap's (`tapHurts`). */
export const drawHurt = (held: number): number => Math.max(0, held - DRAW.long) * DRAW.perSecond;

export interface Kit {
  /** Where its refills are counted: the cigarettes column or an item of the bag. */
  refill: 'cigarettes' | 'heat-sticks' | 'vape-liquid';
  /** The device that must be owned first. */
  device?: 'heater' | 'vape';
  /** Seconds until it is smoked out by itself. */
  burn: number;
  /** A cigarette grows ash and leaves a butt; a stick leaves a butt; a vape leaves nothing. */
  ash: boolean; butt: boolean;
  name: string;
}
export const KIT: Record<Smokable, Kit> = {
  cig: { refill: 'cigarettes', burn: 180, ash: true, butt: true, name: 'Цигарка' },
  stick: { refill: 'heat-sticks', device: 'heater', burn: 150, ash: false, butt: true, name: 'Стік' },
  vape: { refill: 'vape-liquid', device: 'vape', burn: 150, ash: false, butt: false, name: 'Вейп' },
};

/** Seconds from taking it out to the first drag: striking a match takes longest, a vape needs nothing. */
export function lightSeconds(kind: Smokable, lighter: Lighter): number {
  if (kind === 'vape') return 0.6;
  if (kind === 'stick') return 2.2;
  return lighter === 'matches' ? 2.8 : lighter === 'lighter-petrol' ? 2.3 : 1.9;
}

/** What the player carries that smoking needs. */
export interface SmokeStock { cigarettes: number; bag: Record<string, number> }
export const refills = (kind: Smokable, p: SmokeStock): number => (KIT[kind].refill === 'cigarettes' ? p.cigarettes : p.bag[KIT[kind].refill] ?? 0);
export const hasDevice = (kind: Smokable, p: SmokeStock): boolean => !KIT[kind].device || (p.bag[KIT[kind].device!] ?? 0) > 0;
/** Why it cannot be smoked now, as told to the player; null when it can. */
export function cannotSmoke(kind: Smokable, p: SmokeStock): string | null {
  if (!hasDevice(kind, p)) return kind === 'stick' ? 'Спершу купіть нагрівач «Жар»' : 'Спершу купіть вейп «Хмара»';
  if (refills(kind, p) <= 0) return kind === 'cig' ? 'Цигарок немає. Автомат стоїть надворі' : kind === 'stick' ? 'Стіків немає. Автомат стоїть надворі' : 'Рідина скінчилася. Автомат стоїть надворі';
  return null;
}
/** What the gesture menu lights when nothing was smoked yet: whatever the player has, cigarettes first. */
export const firstSmokable = (p: SmokeStock | null): Smokable => (['cig', 'stick', 'vape'] as const).find((k) => p && !cannotSmoke(k, p)) ?? 'cig';
