import type { Stage } from './Stage';

export const KEYS: Record<string, [number, number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
/** Higher and lower while flying over the city. */
export const LIFT: Record<string, number> = { KeyR: 1, KeyF: -1 };

export interface InputTarget {
  /** Pressed keys, filled and cleared here, read by the engine. */
  keys: Set<string>;
  stage: Stage;
  /** The player yaw, turned by dragging in the editor. */
  turn(dx: number): void;
  act(): void;
  /** Any other key, once per press (the raid's reload, medkit, bomb). */
  key?(code: string): void;
  click(x: number, y: number): void;
  resize(): void;
  /** Whether a click should be ignored (the player is singing). */
  singing(): boolean;
  /** A throw being aimed (a snowball, a butt): the finger drags the landing point instead of turning the view. `down` returns false when nothing is being aimed. */
  aim(phase: 'down' | 'move' | 'up' | 'cancel', x: number, y: number): boolean;
}

/** Keyboard, mouse, touch and wheel. Everything is removed when `signal` aborts. */
export function bindInput(c: HTMLCanvasElement, t: InputTarget, signal: AbortSignal): void {
  const o = { signal }, pts = new Map<number, { x: number; y: number }>();
  let moved = 0, aiming: number | null = null;
  const free = (e: KeyboardEvent) => t.stage.mode === 'play' && !(e.target as HTMLElement).closest?.('input,textarea,select') && !document.querySelector('[role=dialog]');
  addEventListener('resize', () => t.resize(), o);
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && !e.repeat && free(e)) { t.act(); e.preventDefault(); }
    else if (!e.repeat && !e.ctrlKey && !e.metaKey && free(e)) t.key?.(e.code);
    if (KEYS[e.code] && free(e)) { t.keys.add(e.code); e.preventDefault(); }
    if (LIFT[e.code] && free(e)) t.keys.add(e.code);
    if (e.key === 'Shift') t.keys.add('Shift');
  }, o);
  addEventListener('keyup', (e) => { t.keys.delete(e.code); if (e.key === 'Shift') t.keys.delete('Shift'); }, o);
  addEventListener('blur', () => t.keys.clear(), o);
  c.addEventListener('pointerdown', (e) => {
    c.setPointerCapture(e.pointerId);
    if (aiming === null && !pts.size && t.stage.mode === 'play' && t.aim('down', e.clientX, e.clientY)) { aiming = e.pointerId; return; }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = pts.size > 1 ? 99 : 0;
  }, o);
  c.addEventListener('pointermove', (e) => {
    if (e.pointerId === aiming) { t.aim('move', e.clientX, e.clientY); return; }
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (pts.size === 2) {
      const other = [...pts.entries()].find(([id]) => id !== e.pointerId)![1];
      t.stage.zoom(Math.hypot(p.x - other.x, p.y - other.y) / Math.max(1, Math.hypot(e.clientX - other.x, e.clientY - other.y)));
    } else if ((moved += Math.abs(dx) + Math.abs(dy)) > 7) { if (t.stage.mode === 'edit') t.turn(dx * 0.01); else if (t.stage.mode === 'play') t.stage.drag(dx, dy); }
    p.x = e.clientX; p.y = e.clientY;
  }, o);
  c.addEventListener('pointerup', (e) => {
    if (e.pointerId === aiming) { aiming = null; t.aim('up', e.clientX, e.clientY); return; }
    pts.delete(e.pointerId); if (moved <= 7 && t.stage.mode === 'play' && !t.singing()) t.click(e.clientX, e.clientY);
  }, o);
  c.addEventListener('pointercancel', (e) => { if (e.pointerId === aiming) { aiming = null; t.aim('cancel', e.clientX, e.clientY); } pts.delete(e.pointerId); }, o);
  c.addEventListener('wheel', (e) => { e.preventDefault(); t.stage.zoom(1 + e.deltaY * 0.001); }, { ...o, passive: false });
}
