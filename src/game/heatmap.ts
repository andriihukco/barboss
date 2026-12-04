import type { Who } from '../net/app';

/** Position heatmap for tracking where players spend most time */
export interface Heatmap {
  hallId: string;
  cellX: number;
  cellY: number;
  visits: number;
  timestamp: number;
}

/** Session replay: recording of all events during a game session */
export interface SessionReplay {
  id: string;
  hallId: string;
  startTime: number;
  endTime: number;
  playerCount: number;
  events: ReplayEvent[];
  metadata: {
    version: string;
    gameVersion: string;
  };
}

export interface ReplayEvent {
  timestamp: number;
  type: 'join' | 'move' | 'sit' | 'action' | 'chat' | 'leave' | 'game_start' | 'game_end';
  playerId: string;
  data: Record<string, unknown>;
}

/** Track position for heatmap */
export function recordHeatmapPosition(hallId: string, x: number, y: number): Heatmap {
  const cellSize = 2; // 2-unit cells for aggregation
  const cellX = Math.floor(x / cellSize);
  const cellY = Math.floor(y / cellSize);
  
  return {
    hallId,
    cellX,
    cellY,
    visits: 1,
    timestamp: Date.now(),
  };
}

/** Aggregate heatmap data */
export function aggregateHeatmaps(heatmaps: Heatmap[]): Map<string, number> {
  const aggregated = new Map<string, number>();
  
  for (const hm of heatmaps) {
    const key = `${hm.hallId}:${hm.cellX},${hm.cellY}`;
    const current = aggregated.get(key) ?? 0;
    aggregated.set(key, current + hm.visits);
  }
  
  return aggregated;
}

/** Record event for session replay */
export function createReplayEvent(
  type: ReplayEvent['type'],
  playerId: string,
  data: Record<string, unknown>,
): ReplayEvent {
  return {
    timestamp: Date.now(),
    type,
    playerId,
    data,
  };
}

/** Create new replay session */
export function createSessionReplay(hallId: string): SessionReplay {
  return {
    id: `replay_${hallId}_${Date.now()}`,
    hallId,
    startTime: Date.now(),
    endTime: 0,
    playerCount: 0,
    events: [],
    metadata: {
      version: '1.0',
      gameVersion: '1.0.0',
    },
  };
}

/** Add event to replay */
export function addReplayEvent(replay: SessionReplay, event: ReplayEvent): void {
  replay.events.push(event);
  replay.endTime = event.timestamp;
}

/** Compress replay for storage (remove redundant positions) */
export function compressReplay(replay: SessionReplay): SessionReplay {
  const compressed = { ...replay };
  const seen = new Map<string, number>();
  
  // Keep track of last position per player
  const filtered: ReplayEvent[] = [];
  
  for (const event of replay.events) {
    const key = `${event.playerId}:${event.type}`;
    
    // Skip consecutive duplicate position events from same player
    if (event.type === 'move' && seen.has(key)) {
      const lastIndex = seen.get(key)!;
      const lastEvent = filtered[lastIndex];
      
      // Only keep if position changed significantly
      const lastData = lastEvent.data as Record<string, unknown>;
      const currData = event.data as Record<string, unknown>;
      
      if (Math.hypot(
        (lastData.x as number) - (currData.x as number),
        (lastData.y as number) - (currData.y as number),
      ) < 0.5) {
        continue; // Skip
      }
    }
    
    seen.set(key, filtered.length);
    filtered.push(event);
  }
  
  compressed.events = filtered;
  return compressed;
}
