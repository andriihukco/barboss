import { THEME } from '../game/theme';

export type Kind = 'bicycle' | 'moto' | 'skate' | 'scooter' | 'sled' | 'snowmobile' | 'snowboard' | 'kicksled';
type At = readonly [number, number, number];
/**
 * How one vehicle is ridden. `seat` is the height of the saddle; null means the rider stands.
 * `grip` is the left hand and `foot` the left foot, mirrored for the right side; `feet` gives both (left, right) when they differ.
 * `turn` is how far a standing rider's body is turned from the way they go, `drop` how far the hips come down (bent knees, or a seat lower than a chair), `top` the speed in m/s.
 */
export interface Vehicle { seat: number | null; grip: At | null; foot: At; feet?: readonly [At, At]; crank: readonly [number, number, number, number] | null; lean: number; turn?: number; drop?: number; top: number; hit: At; name: string; ride: string; off: string }
export const VEHICLES: Record<Kind, Vehicle> = {
  bicycle: { seat: 0.75, grip: [0.25, 0.92, 0.29], foot: [0.11, 0.4, -0.04], crank: [0.11, 0.4, -0.04, 0.08], lean: 0.3, top: 6.5, hit: [0.7, 1, 1.7], name: 'Велосипед', ride: 'Поїхати на велосипеді', off: 'Злізти з велосипеда' },
  moto: { seat: 0.74, grip: [0.29, 0.96, 0.34], foot: [0.2, 0.36, -0.02], crank: null, lean: 0.22, top: 9, hit: [0.8, 1.1, 1.9], name: 'Мотоцикл', ride: 'Поїхати на мотоциклі', off: 'Злізти з мотоцикла' },
  skate: { seat: null, grip: null, foot: [0, 0.2, 0], feet: [[0, 0.2, 0.2], [0, 0.2, -0.2]], crank: null, lean: 0.12, turn: -1.25, drop: 0.09, top: 5.6, hit: [0.6, 0.5, 1.1], name: 'Скейт', ride: 'Поїхати на скейті', off: 'Зійти зі скейта' },
  scooter: { seat: null, grip: [0.2, 0.98, 0.36], foot: [0, 0.24, 0], feet: [[0.05, 0.24, 0.1], [-0.05, 0.24, -0.2]], crank: null, lean: 0.08, drop: 0.05, top: 7.2, hit: [0.6, 1.1, 1.3], name: 'Електросамокат', ride: 'Поїхати на самокаті', off: 'Зійти із самоката' },
  sled: { seat: 0.34, grip: [0.13, 0.5, 0.34], foot: [0.12, 0.3, 0.46], crank: null, lean: -0.08, drop: 0.11, top: 5.6, hit: [0.6, 0.6, 1.3], name: 'Санчата', ride: 'Поїхати на санчатах', off: 'Встати із санчат' },
  snowmobile: { seat: 0.7, grip: [0.28, 0.98, 0.46], foot: [0.37, 0.31, -0.08], crank: null, lean: 0.34, top: 8.6, hit: [0.95, 1.1, 2.1], name: 'Снігохід', ride: 'Поїхати на снігоході', off: 'Зійти зі снігохода' },
  snowboard: { seat: null, grip: null, foot: [0, 0.14, 0], feet: [[0, 0.14, 0.24], [0, 0.14, -0.24]], crank: null, lean: 0.16, turn: -1.3, drop: 0.12, top: 6.8, hit: [0.6, 0.4, 1.6], name: 'Сноуборд', ride: 'Поїхати на сноуборді', off: 'Зійти зі сноуборда' },
  kicksled: { seat: null, grip: [0.18, 0.95, -0.08], foot: [0.17, 0.16, -0.42], crank: null, lean: 0.14, drop: 0.06, top: 6, hit: [0.6, 1, 1.7], name: 'Фінські сани', ride: 'Поїхати на санях', off: 'Зійти із саней' },
};
const USUAL: Kind[] = ['bicycle', 'moto', 'skate', 'scooter'], WINTER: Kind[] = ['sled', 'snowmobile', 'snowboard', 'kicksled'];
/** What stands at place `id`: every stop has one of each, and at Christmas the winter ones. */
export const kindOf = (id: number): Kind => (THEME.christmas ? WINTER : USUAL)[id % 4];
