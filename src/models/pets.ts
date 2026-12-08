/** Companions a guest may bring along. */
export const PETS = [
  ['', 'Без друга'],
  ['dog-corgi', 'Коргі'], ['dog-shiba', 'Шиба'], ['dog-beagle', 'Бігль'], ['dog-lab', 'Лабрадор'], ['dog-dalmatian', 'Далматин'],
  ['cat-ginger', 'Рудий кіт'], ['cat-tuxedo', 'Чорно-білий кіт'], ['cat-grey', 'Сірий кіт'], ['cat-siamese', 'Сіамський кіт'], ['cat-calico', 'Триколірна кішка'],
] as const;
/** What a companion wears: a hat, a scarf and a jumper, each bought on its own. */
export interface PetWear { hat: string; scarf: string; coat: string }
export const PET_HATS: readonly (readonly [string, string])[] = [['', 'Без капелюха'], ['cap', 'Кепка'], ['santa', 'Ковпак'], ['beanie', 'Шапочка'], ['bow', 'Бантик'], ['party', 'Святковий ковпачок']];
export const PET_SCARVES: readonly (readonly [string, string])[] = [['', 'Без шарфа'], ['red', 'Червоний шарф'], ['blue', 'Синій шарф'], ['stripe', 'Новорічний шарф'], ['green', 'Зелений шарф'], ['knit', 'В\'язаний шарф'], ['bandana', 'Бандана']];
export const PET_COATS: readonly (readonly [string, string])[] = [['', 'Без одягу'], ['sweater', 'Светр'], ['hoodie', 'Худі'], ['xmas', 'Новорічний светр'], ['snow', 'Светр зі сніжинками'], ['dots', 'Светр у горошок'], ['raincoat', 'Дощовик'], ['puffer', 'Пуховик']];
export const isPet = (id: unknown): id is string => typeof id === 'string' && PETS.some(([p]) => p === id);
export const petName = (id: string): string => PETS.find(([p]) => p === id)?.[1] ?? '';

/** How far a pet stays behind its owner, measured along the way they both walked. */
export const GAP = 0.85;
export interface Spot { x: number; z: number }

/** Footsteps of the owner. Pets only step where somebody has already walked, so they never end up inside furniture. */
export class Trail {
  private steps: Spot[] = [];
  reset(p: Spot): void { this.steps = [{ x: p.x, z: p.z }]; }
  get end(): Spot | undefined { return this.steps[0]; }
  /** Adds the owner's position. @returns false when they jumped somewhere else. */
  push(p: Spot): boolean {
    const l = this.steps.at(-1), d = l ? Math.hypot(p.x - l.x, p.z - l.z) : 99;
    if (d > 2.5) return false;
    if (d > 0.12) this.steps.push({ x: p.x, z: p.z });
    return true;
  }
  /** Length of the way from the pet to the owner. */
  length(from: Spot): number { let sum = 0, at = from; for (const s of this.steps) { sum += Math.hypot(s.x - at.x, s.z - at.z); at = s; } return sum; }
  /** Moves `from` along the trail by `dist`, forgetting the steps it has passed. */
  advance(from: Spot, dist: number): Spot {
    let { x, z } = from;
    while (dist > 0 && this.steps.length) {
      const s = this.steps[0], d = Math.hypot(s.x - x, s.z - z);
      if (d <= dist) { x = s.x; z = s.z; dist -= d; if (this.steps.length === 1) break; this.steps.shift(); } else { x += ((s.x - x) / d) * dist; z += ((s.z - z) / d) * dist; dist = 0; }
    }
    return { x, z };
  }
}
