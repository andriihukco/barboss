import { BARMAN_NAME } from '../game/barman';
import { randomAppearance, seededRandom, type Appearance } from './look';

/** Пилип in the bar's uniform: a dark T-shirt with the BB on the chest, dark jeans, a moustache. The welcome cards show the same face. */
export const BARMAN: Appearance = {
  ...randomAppearance(seededRandom(3), BARMAN_NAME, 'male'),
  outfit: 'shop-clerk', outer: '', hair: 'commuter', hat: '', glasses: '', beard: 'van-cruiser', extra: '', pet: '',
  topColor: '#1d1a19', bottomColor: '#2b3446', hairColor: '#3a2a20', uniform: true,
};
