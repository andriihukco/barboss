import { DEFAULT_LAYOUTS } from './floor-designs';
import { layoutProblems, sanitizeLayout, type FloorLayout } from './floor-layout';
import { sanitizeFloorStyle, type FloorStyle } from './interior-style';
import { isRude } from './names';

/** A player's own room: the drawing and the look of one floor, the same shapes the admin edits for the upper floor. */
export interface RoomDraft { layout: FloorLayout; style: FloorStyle }
/** What a browser is told about the room it is in. */
export interface RoomView extends RoomDraft { id: string; name: string; owner: string }
/** The most things one room holds, and the longest name. */
export const ROOM_PROPS = 80, ROOM_NAME = 28;
/** Things that only make sense in the main bar: the loudspeakers belong to its music machine, the shelf to its counter. */
export const ROOM_BANNED = new Set(['pa-speaker', 'back-shelf', 'bar-counter']);
export type RoomKind = 'public' | 'private';
export const ROOM_KINDS: RoomKind[] = ['public', 'private'];

/** A room name: two to 28 characters, no rude words. Throws `bad_room`. */
export function roomName(value: unknown): string {
  const name = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  if (name.length < 2 || name.length > ROOM_NAME || name.split(' ').some((w) => isRude(w))) throw new Error('bad_room');
  return name;
}

/**
 * Checks what a browser sent as a room. Throws `bad_interior_settings` for a malformed drawing, `too_many_props` over the limit,
 * `bad_prop` for a thing that belongs to the main bar, and `blocked_room` when a guest could not walk to every part of it.
 */
export function sanitizeRoom(layout: unknown, style: unknown): RoomDraft {
  const clean = sanitizeLayout(layout), look = sanitizeFloorStyle(style);
  if (clean.props.length > ROOM_PROPS) throw new Error('too_many_props');
  if (clean.props.some((p) => ROOM_BANNED.has(p.model))) throw new Error('bad_prop');
  if (layoutProblems('upper', clean).length) throw new Error('blocked_room');
  return { layout: clean, style: look };
}

/** A new room starts as the upper floor looks now, without the things that belong to the bar. */
export const STARTER: FloorLayout = { ...DEFAULT_LAYOUTS.upper, props: DEFAULT_LAYOUTS.upper.props.filter((p) => !ROOM_BANNED.has(p.model)).slice(0, ROOM_PROPS) };
