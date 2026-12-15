/** What a rider can get onto in the city: the vehicles of the bar's street and the parked cars. A mount is named by the key of its thing on the pavement (cityProps.ts). */
import { CARS_DRIVE, DRIVES, ON_FOOT, type Drive } from '../game/cityDrive';
import { VEHICLES, type Kind } from './vehicles';

const RIDE = 'ride:';
export const rideKey = (k: Kind): string => RIDE + k;
export const kindIn = (key: string): Kind | null => (key.startsWith(RIDE) ? (key.slice(RIDE.length) as Kind) : null);
const CAR_WORDS: Record<string, [on: string, off: string]> = { 'passenger-car': ['Сісти в авто', 'Вийти з авто'], 'taxi-cab': ['Сісти в таксі', 'Вийти з таксі'], 'delivery-van': ['Сісти у фургон', 'Вийти з фургона'] };
const car = (key: string): string => key.split(':')[0];
export const isMount = (key: string): boolean => key.startsWith(RIDE) || car(key) in CAR_WORDS;
/** How it goes; null is the player's own feet. */
export const driveOf = (key: string | null): Drive => { if (key === null) return ON_FOOT; const k = kindIn(key); return k ? DRIVES[k] : CARS_DRIVE[car(key)] ?? DRIVES.moto; };
/** Half its length, for the fire behind it and the room in front. */
export const halfOf = (key: string | null): number => { if (key === null) return 0.3; const k = kindIn(key); return k ? VEHICLES[k].hit[2] / 2 : car(key) === 'delivery-van' ? 2.75 : 2.3; };
export const onText = (key: string): string => { const k = kindIn(key); return k ? VEHICLES[k].ride : CAR_WORDS[car(key)][0]; };
export const offText = (key: string): string => { const k = kindIn(key); return k ? VEHICLES[k].off : CAR_WORDS[car(key)][1]; };
