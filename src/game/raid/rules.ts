/** The numbers of a raid: one place, so balance is a change of one file. Distances in metres, times in milliseconds unless named. */

export const RAID = {
  /** The arena is (2 * RADIUS + 1) rooms across, centred on the entrance room (0, 0). */
  radius: 4,
  /** The length of a raid, and the wait for more teams once the first one is queued. */
  time: 10 * 60_000, wait: 45_000,
  /** Teams in one raid, and people in a team. */
  teams: 4, team: 4,
  /** A raid with fewer teams than this is filled up with teams of bots. */
  minTeams: 3,
  /** The storm closes in from this moment on, until it covers everything but the exit room. */
  stormFrom: 4 * 60_000, stormTo: 9 * 60_000,
  /** Damage a second outside the storm's edge. */
  stormDamage: 6,
  /** Standing on the exit plate this long takes a player out with what they carry. */
  exitHold: 3000,
} as const;

export const PLAYER = { hp: 100, radius: 0.35, run: 6, /** What the server lets a body cover: a margin over `run` for the delay of the network. */ speedCheck: 7, pickup: 1.4 } as const;

export type WeaponId = 'pistol' | 'shotgun';
export interface Weapon {
  id: WeaponId; name: string;
  /** Damage of one pellet at close range, how many pellets a shot has, and the cone they spread over, in degrees. */
  damage: number; pellets: number; spread: number;
  /** Shots a second, shots in a magazine, seconds to reload. */
  rate: number; mag: number; reload: number;
  /** Metres: full damage up to `near`, falling to a third at `range`, nothing beyond. */
  near: number; range: number;
}
export const WEAPONS: Record<WeaponId, Weapon> = {
  pistol: { id: 'pistol', name: 'Пістолет', damage: 18, pellets: 1, spread: 3, rate: 4, mag: 12, reload: 1.4, near: 10, range: 25 },
  shotgun: { id: 'shotgun', name: 'Дробовик', damage: 8, pellets: 6, spread: 9, rate: 1, mag: 6, reload: 2.2, near: 8, range: 14 },
};

export type ItemKind = 'ammo' | 'medkit' | 'bomb' | 'scrap' | 'shotgun' | 'crate';
export interface ItemInfo { name: string; /** How many it gives: rounds, hit points, bombs, scrap. */ amount: number; color: string }
export const ITEMS: Record<ItemKind, ItemInfo> = {
  ammo: { name: 'Набої', amount: 12, color: '#f2c14e' },
  medkit: { name: 'Аптечка', amount: 40, color: '#ff5d5d' },
  bomb: { name: 'Бомба', amount: 1, color: '#ff8a3d' },
  scrap: { name: 'Уламки', amount: 5, color: '#9fb4c7' },
  shotgun: { name: 'Дробовик', amount: 1, color: '#c98f5a' },
  crate: { name: 'Ящик', amount: 4, color: '#a8743c' },
};
/** A crate always holds scrap, and one more thing by these weights; a full pack never turns a crate away, it only loses the extra. */
export const CRATE = { scrapMin: 3, scrapMax: 5, extra: [['ammo', 40], ['medkit', 25], ['bomb', 20]] as [ItemKind, number][] } as const;
/** A medkit works after this long without moving. */
export const MEDKIT = { hold: 2000 } as const;
/** A bomb: full damage in the middle, nothing at `radius`; a wall in the way halves it; it goes off `fuse` after it is thrown. */
export const BOMB = { damage: 80, radius: 3, fuse: 2500, wall: 0.5 } as const;

export type MonsterKind = 'crawler' | 'spitter' | 'boss';
export interface MonsterInfo {
  name: string; hp: number; radius: number; speed: number;
  /** How far it notices a player in the open, how far it hits from, the hit, seconds between hits. */
  sight: number; reach: number; damage: number; every: number;
  /** A shooter keeps this far from its target when it can. */
  keep: number;
  /** The scrap it drops. */
  scrap: number;
}
export const MONSTERS: Record<MonsterKind, MonsterInfo> = {
  crawler: { name: 'Повзун', hp: 40, radius: 0.4, speed: 3.2, sight: 8, reach: 1.1, damage: 12, every: 0.8, keep: 0, scrap: 2 },
  spitter: { name: 'Плювака', hp: 30, radius: 0.4, speed: 2, sight: 10, reach: 9, damage: 10, every: 1.6, keep: 6, scrap: 3 },
  boss: { name: 'Страж виходу', hp: 400, radius: 0.8, speed: 2.2, sight: 12, reach: 1.7, damage: 25, every: 1.2, keep: 0, scrap: 30 },
};

/** What a raid pays: money only for leaving alive with something, never for a kill. The database holds the real figures and the daily limit. */
export const PAY = { exit: 80 } as const;

/** The bots that fill an empty team: the same body and rules as a player, a little slower to see and not quite sure in the aim. */
export const BOT = { /** Seconds from first seeing a foe to the first shot. */ react: 0.4, /** Aim error in degrees (bell-shaped). */ aim: 6, /** Metres a second. */ speed: 4.5, /** Below this a bot uses a medkit when nobody is in sight. */ hurt: 30, /** From this moment on a bot heads for the exit whatever lies about. */ leave: 5.5 * 60_000 } as const;
