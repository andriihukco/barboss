/**
 * Cat Easter Egg - 3D representation
 * The street cat is a pet rig of its own: it walks to where the cat manager wants it, sits down when it gets there, and hops when it is petted.
 */

import * as THREE from 'three';
import type { Pack } from '../models/pack';
import type { CatState } from '../game/cat';
import { Pet } from './Pet';

export class Cat {
  private pet: Pet;
  public holder: THREE.Group;
  public pick: THREE.Mesh; // Click target
  private out = false;
  private petted = false;

  constructor(pack: Pack, kind: string = 'cat-ginger') {
    this.pet = new Pet(pack, kind, 'cat');
    this.holder = this.pet.group;
    this.pick = this.pet.pick;
    // Not somebody's companion: clicking it opens the cat's own menu.
    delete this.pick.userData.pet;
    this.pick.userData.cat = true;
    this.holder.userData.cat = true;
    this.holder.visible = false;
  }

  update(state: CatState, dt: number): void {
    if (!state.isOut) {
      this.holder.visible = false;
      this.out = false;
      return;
    }
    // The cat steps out of its hole beside the spot the manager gives it.
    if (!this.out) { this.out = true; this.holder.visible = true; this.pet.place(state.position, 0); }
    this.pet.update(dt, state.position, 0, 1.3);
    if (state.beingPetted && !this.petted) this.pet.cuddle();
    this.petted = state.beingPetted;
  }

  dispose(): void {
    this.pet.dispose();
  }
}
