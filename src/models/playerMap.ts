/** What the server sends for the player map (server/playerMap.ts builds it; groups under three people never get here). */
export interface MapPin { id: number; name: string; oblast: string; lat: number; lon: number; n: number }
export interface MapOblast { name: string; lat: number; lon: number; n: number; rest: number }
export interface PlayerMap { total: number; pins: MapPin[]; oblasts: MapOblast[] }
