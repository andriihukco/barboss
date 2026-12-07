import { ROOM_GRID, layoutProblems, linkKey, sanitizeLayout, type FloorLayout, type Link } from './floor-layout';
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
  const clean = sanitizeLayout(layout, ROOM_GRID), look = sanitizeFloorStyle(style);
  if (clean.props.length > ROOM_PROPS) throw new Error('too_many_props');
  if (clean.props.some((p) => ROOM_BANNED.has(p.model))) throw new Error('bad_prop');
  if (layoutProblems('upper', clean, ROOM_GRID, false).length) throw new Error('blocked_room');
  return { layout: clean, style: look };
}

/** A new room starts as one open hall of 15 by 12 metres with a sofa, a table and a plant: every inner wall is taken away, and the walls can be put back. */
const OPEN: Record<string, Link> = {};
for (let row = 0; row < ROOM_GRID.rows; row++) for (let col = 0; col < ROOM_GRID.cols; col++) {
  if (col < ROOM_GRID.cols - 1) OPEN[linkKey(col, row, 'e')] = 'open';
  if (row < ROOM_GRID.rows - 1) OPEN[linkKey(col, row, 's')] = 'open';
}
export const STARTER: FloorLayout = {
  names: {}, links: OPEN,
  props: [
    { id: 's1', model: 'lobby-sofa', col: 2, row: 0, side: 'n', shift: 0, inward: 0, turn: 0 },
    { id: 's2', model: 'lobby-table', col: 2, row: 1, side: 'c', shift: 0, inward: 0, turn: 0 },
    { id: 's3', model: 'parlour-plant', col: 0, row: 0, side: 'w', shift: 0, inward: 0, turn: 0 },
  ],
};
