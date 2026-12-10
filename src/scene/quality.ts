import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** How rich the surfaces are: `high` has real materials (grain, reflections), `low` keeps the flat look that was tuned for slow phones. */
export type Tier = 'high' | 'low';
export type Pref = 'auto' | Tier;
const KEY = 'bb-graphics';

export const readPref = (): Pref => { try { const v = localStorage.getItem(KEY); return v === 'high' || v === 'low' ? v : 'auto'; } catch { return 'auto'; } };
export function savePref(p: Pref): void { try { if (p === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, p); } catch { /* private mode */ } }

/** Auto: a phone or tablet with few cores or little memory stays on `low`; a desktop or a strong phone gets `high`. */
function guess(): Tier {
  if (typeof navigator === 'undefined' || typeof matchMedia !== 'function') return 'low';
  const nav = navigator as Navigator & { deviceMemory?: number };
  const touch = matchMedia('(pointer: coarse)').matches;
  if ((nav.hardwareConcurrency ?? 4) < 6) return 'low';
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return 'low';
  return touch && Math.min(screen.width, screen.height) < 480 && (nav.hardwareConcurrency ?? 4) < 8 ? 'low' : 'high';
}

/** The tier a choice gives on this device (what `auto` would pick, or the forced one). */
export const resolve = (p: Pref): Tier => (p === 'auto' ? guess() : p);

let cached: Tier | null = null;
/** The tier for this page load. It is read once, so every material of a load agrees; a change applies on the next load. */
export function tier(): Tier {
  if (cached) return cached;
  const p = readPref();
  return (cached = resolve(p));
}

/** Soft room light for the materials that can use it (standard and physical ones): metal and varnish get something to reflect. */
export function lightScene(r: THREE.WebGLRenderer, scene: THREE.Scene): void {
  if (tier() === 'low') return;
  const gen = new THREE.PMREMGenerator(r);
  scene.environment = gen.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  gen.dispose();
}
