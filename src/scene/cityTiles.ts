/**
 * Client-side tile loader: fetches OsmTile binary blobs from the game server
 * and converts world tile coordinates to scene positions.
 */
import { decodeTile, type OsmTile, TILE_SIZE_M } from '../game/osmTile';

/**
 * Fetches tile (tz, tx) from `/api/osm/:z/:x`.
 * Returns null for 404 (tile out of radius or empty).
 * Throws on any other HTTP error.
 */
export async function loadTile(tz: number, tx: number): Promise<OsmTile | null> {
  const r = await fetch(`/api/osm/${tz}/${tx}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`OSM tile ${tz}/${tx}: HTTP ${r.status}`);
  const buf = await r.arrayBuffer();
  return decodeTile(buf);
}

/**
 * Returns the world-space position of a tile's NW corner.
 * Tile (0,0) NW corner = city centre = world origin.
 * x east, z south, y always 0.
 */
export function tilePosition(tz: number, tx: number): { x: number; y: number; z: number } {
  return { x: tx * TILE_SIZE_M, y: 0, z: tz * TILE_SIZE_M };
}
