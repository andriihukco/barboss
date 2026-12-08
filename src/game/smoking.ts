/**
 * What can be smoked and what lights it. Money and stock are decided on the server (048_smoke_kit.sql): a refill is only sold to whoever
 * owns its device, and `light_up` takes one refill out of the pocket. Matches are free, so nobody loses smoking; a bought lighter replaces them.
 */

/** Cigarettes, the tobacco heater's sticks, the vape's liquid. */
export type Smokable = 'cig' | 'stick' | 'vape';
/** What lights a cigarette, from the free matches to the petrol lighter. */
export type Lighter = 'matches' | 'lighter' | 'lighter-clip' | 'lighter-petrol';

/** Bought lighters, best first: the best one owned is used. */
const BOUGHT: Lighter[] = ['lighter-petrol', 'lighter-clip', 'lighter'];
export const lighterOf = (bag: Record<string, number>): Lighter => BOUGHT.find((l) => (bag[l] ?? 0) > 0) ?? 'matches';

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
