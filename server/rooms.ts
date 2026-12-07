import { createHash, timingSafeEqual } from 'node:crypto';
import type { RoomDraft } from '../src/game/room';

/** A player's room as the server keeps it. The token hash is private to the server: it is never sent to a browser. */
export interface StoredRoom extends RoomDraft { id: string; name: string; owner: string; kind: 'public' | 'private'; tokenHash: string | null }
/** What a browser is told about the room it is in. */
export interface RoomView extends RoomDraft { id: string; name: string; owner: string }

export const roomTokenHash = (token: string): string => createHash('sha256').update(token).digest('hex');
/** Does `given` open this room? A public room opens for anybody; a private one for its owner, or for a token whose hash matches. */
export function mayEnter(room: StoredRoom, uid: string, given: unknown): boolean {
  if (room.owner === uid || !room.tokenHash) return true;
  if (typeof given !== 'string' || given.length > 80) return false;
  const a = Buffer.from(roomTokenHash(given)), b = Buffer.from(room.tokenHash);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const viewOf = (r: StoredRoom): RoomView => ({ id: r.id, name: r.name, owner: r.owner, layout: r.layout, style: r.style });
