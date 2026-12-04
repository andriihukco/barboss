/**
 * Cat Easter Egg System
 * A cat that lives near the park entry hole, sometimes comes out, can be petted for aura/karma.
 * Based on cat from polymolly.dev
 */

export interface CatState {
  /** Is the cat currently visible/out */
  isOut: boolean;
  /** Position when out */
  position: { x: number; z: number };
  /** Time until next state change (seconds) */
  nextChange: number;
  /** Is the cat currently being petted */
  beingPetted: boolean;
  /** Animation state */
  animation: 'idle' | 'walking' | 'sitting' | 'stretching';
}

/** How long the cat stays out/in (random range) */
const OUT_TIME = { min: 30, max: 120 };
const IN_TIME = { min: 60, max: 180 };
/** Cooldown between petting the same cat */
const PET_COOLDOWN = 300; // 5 minutes

export class CatManager {
  private state: CatState;
  private lastPetTime = 0;
  private holePos: { x: number; z: number };
  private roam: { x: number; z: number };

  constructor(holePos: { x: number; z: number }, roam = { x: 2, z: 2 }) {
    this.holePos = holePos;
    this.roam = roam;
    // Out on first load, so the egg can be found.
    const isOut = true;
    this.state = {
      isOut,
      position: { ...holePos },
      nextChange: this.randomTime(isOut ? OUT_TIME : IN_TIME),
      beingPetted: false,
      animation: 'idle',
    };
  }

  private randomTime(range: { min: number; max: number }): number {
    return range.min + Math.random() * (range.max - range.min);
  }

  /** Update cat behavior */
  tick(dt: number): void {
    this.state.nextChange -= dt;

    if (this.state.nextChange <= 0) {
      if (this.state.isOut) {
        // Cat goes back inside
        this.state.isOut = false;
        this.state.nextChange = this.randomTime(IN_TIME);
        this.state.animation = 'idle';
      } else {
        // Cat comes out
        this.state.isOut = true;
        this.state.position = {
          x: this.holePos.x + (Math.random() - 0.5) * 2 * this.roam.x,
          z: this.holePos.z + (Math.random() - 0.5) * 2 * this.roam.z,
        };
        this.state.nextChange = this.randomTime(OUT_TIME);
        this.state.animation = Math.random() > 0.5 ? 'sitting' : 'idle';
      }
    }

    // Random animation changes when out
    if (this.state.isOut && !this.state.beingPetted && Math.random() < dt * 0.1) {
      const animations: CatState['animation'][] = ['idle', 'sitting', 'stretching'];
      this.state.animation = animations[Math.floor(Math.random() * animations.length)];
      
      // Sometimes move to a new position
      if (Math.random() < 0.3) {
        this.state.position = {
          x: this.holePos.x + (Math.random() - 0.5) * 2 * this.roam.x,
          z: this.holePos.z + (Math.random() - 0.5) * 2 * this.roam.z,
        };
        this.state.animation = 'walking';
      }
    }
  }

  /** Try to pet the cat. Returns aura reward if successful */
  tryPet(now: number): number {
    if (!this.state.isOut) return 0;
    if (now - this.lastPetTime < PET_COOLDOWN) return 0;

    this.lastPetTime = now;
    this.state.beingPetted = true;
    this.state.animation = 'idle';

    // Reset petting state after animation
    setTimeout(() => {
      this.state.beingPetted = false;
    }, 2000);

    return 1; // Give 1 aura point
  }

  /** Check if player is close enough to interact with cat */
  canPet(playerPos: { x: number; z: number }, now: number): boolean {
    if (!this.state.isOut) return false;
    if (now - this.lastPetTime < PET_COOLDOWN) return false;

    const dx = playerPos.x - this.state.position.x;
    const dz = playerPos.z - this.state.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);

    return dist < 1.5; // Within 1.5 meters
  }

  getState(): CatState {
    return { ...this.state };
  }

  /** Force cat to come out (for testing or events) */
  forceOut(): void {
    this.state.isOut = true;
    this.state.position = { ...this.holePos };
    this.state.nextChange = this.randomTime(OUT_TIME);
    this.state.animation = 'sitting';
  }
}

/** Global cat manager instance */
let catManager: CatManager | null = null;

export function initCat(holePos: { x: number; z: number }, roam?: { x: number; z: number }): CatManager {
  catManager = new CatManager(holePos, roam);
  return catManager;
}

export function getCatManager(): CatManager | null {
  return catManager;
}

export function tickCat(dt: number): void {
  if (catManager) {
    catManager.tick(dt);
  }
}

export function petCat(playerPos: { x: number; z: number }, now: number): number {
  if (!catManager) return 0;
  if (!catManager.canPet(playerPos, now)) return 0;
  return catManager.tryPet(now);
}
