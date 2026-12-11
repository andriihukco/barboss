import { BEARDS, GLASSES, HAIR, HATS, OUTFITS, type Appearance, type Gender } from '../models/look';
import { WEAR, has } from './wear';

/** One slot of a ready hero: what is worn. Everything not listed is taken off (colours go back to "as designed"). */
type Dress = Pick<Appearance, 'outfit' | 'hair'> & Partial<Pick<Appearance, 'hat' | 'glasses' | 'beard'>>;
export interface Profession { id: string; /** Icon name in PolyIcons. */ icon: string; name: Record<Gender, string>; look: Record<Gender, Dress> }

/**
 * Ready heroes named by what they do, built only from the clothes that already exist. The first one is free to everybody;
 * the rest cost what their clothes cost (the sign-up's wallet buys them). Nobody is named after a garment.
 */
export const PROFESSIONS: readonly Profession[] = [
  { id: 'regular', icon: 'cocktails', name: { female: 'Гостя', male: 'Гість' }, look: { female: { outfit: 'suburban-mom', hair: 'suburban-mom' }, male: { outfit: 'shop-clerk', hair: 'commuter' } } },
  { id: 'student', icon: 'books', name: { female: 'Студентка', male: 'Студент' }, look: { female: { outfit: 'student-f', hair: 'suburban-mom' }, male: { outfit: 'student-m', hair: 'commuter' } } },
  { id: 'driver', icon: 'cars', name: { female: 'Водійка', male: 'Водій' }, look: { female: { outfit: 'van-cruiser-f', hair: 'suburban-mom' }, male: { outfit: 'trucker', hair: 'commuter' } } },
  { id: 'barista', icon: 'coffee', name: { female: 'Бариста', male: 'Бариста' }, look: { female: { outfit: 'barista', hair: 'suburban-mom' }, male: { outfit: 'luthier', hair: 'commuter' } } },
  { id: 'rocker', icon: 'music', name: { female: 'Рокерка', male: 'Рокер' }, look: { female: { outfit: 'metalhead-f', hair: 'metalhead-f' }, male: { outfit: 'metalhead', hair: 'commuter' } } },
  { id: 'it', icon: 'tech', name: { female: 'Айтівка', male: 'Айтівець' }, look: { female: { outfit: 'shop-clerk-f', hair: 'suburban-mom' }, male: { outfit: 'it-tech', hair: 'commuter' } } },
  { id: 'teacher', icon: 'writing', name: { female: 'Викладачка', male: 'Викладач' }, look: { female: { outfit: 'commuter-f', hair: 'commuter-f', glasses: 'professor' }, male: { outfit: 'professor', hair: 'commuter', glasses: 'professor' } } },
  { id: 'manager', icon: 'boss', name: { female: 'Менеджерка', male: 'Менеджер' }, look: { female: { outfit: 'power-suit-f', hair: 'power-suit-f' }, male: { outfit: 'commuter', hair: 'commuter' } } },
  { id: 'musician', icon: 'karaoke', name: { female: 'Музикантка', male: 'Музикант' }, look: { female: { outfit: 'session-player-f', hair: 'commuter-f' }, male: { outfit: 'jazz-elder', hair: 'commuter' } } },
  { id: 'sport', icon: 'gym', name: { female: 'Спортсменка', male: 'Спортсмен' }, look: { female: { outfit: 'roller-skater-f', hair: 'suburban-mom' }, male: { outfit: 'gym-member', hair: 'commuter' } } },
  { id: 'skier', icon: 'hiking', name: { female: 'Лижниця', male: 'Лижник' }, look: { female: { outfit: 'apres-guest-f', hair: 'suburban-mom' }, male: { outfit: 'apres-guest', hair: 'commuter' } } },
];

/** The hero as this profession: name, skin, hair colour and the pet stay, everything worn changes. */
export const asProfession = (look: Appearance, id: string): Appearance => {
  const p = PROFESSIONS.find((x) => x.id === id);
  if (!p) return look;
  const d = p.look[look.gender];
  return { ...look, outfit: d.outfit, hair: d.hair, hat: d.hat ?? '', glasses: d.glasses ?? '', beard: d.beard ?? '', extra: '', outer: '', scarf: '', topColor: '', layerColor: '', bottomColor: '', shoeColor: '', outerColor: '' };
};
/** The profession the hero is dressed as right now, if any. */
export const professionOf = (look: Appearance): string | null => PROFESSIONS.find((p) => { const d = p.look[look.gender]; return look.outfit === d.outfit && look.hair === d.hair && look.glasses === (d.glasses ?? '') && !look.outer && !look.hat && !look.extra; })?.id ?? null;
/** What this profession still costs this player: only the things he has not bought. */
export const professionPrice = (look: Appearance, id: string, owned: readonly string[]): number => {
  const a = asProfession(look, id);
  return (['outfit', 'hair', 'hat', 'glasses', 'beard'] as const).reduce((sum, f) => (a[f] && !has(owned, `${f}:${a[f]}`) ? sum + (WEAR[`${f}:${a[f]}`]?.price ?? 0) : sum), 0);
};
/** Every id a profession uses exists in the look lists (a typo would draw nobody). */
export const professionsValid = (): boolean => PROFESSIONS.every((p) => (['female', 'male'] as const).every((g) => {
  const d = p.look[g];
  return OUTFITS[g].some(([id]) => id === d.outfit) && HAIR.some(([id]) => id === d.hair) && (!d.hat || HATS.some(([id]) => id === d.hat)) && (!d.glasses || GLASSES.some(([id]) => id === d.glasses)) && (!d.beard || BEARDS.some(([id]) => id === d.beard));
}));
