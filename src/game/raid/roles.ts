/** The roles of the round mode: four people of the bar, two abilities each. A role is opened by what a player has done in the bar, and it changes
 * tactics only: nobody gets more health or harder shots for having a role. The numbers are in this one file; the server works out every effect. */
import { plural, type PlayerStats } from '../ranks';

export type RoleId = 'singer' | 'barman' | 'card' | 'billiard';
export type AbilityId = 'shout' | 'echo' | 'cocktail' | 'bottle' | 'bluff' | 'trump' | 'break' | 'chalk';

/** One ability. Times in milliseconds, distances in metres. Only the fields the ability uses are set. */
export interface Ability {
  id: AbilityId; name: string; /** What it does, in a line, for the card. */ text: string;
  cooldown: number;
  /** How long its effect lasts; for a shot ability, how long the player has to take the shot. */
  duration: number;
  radius?: number;
  /** Enemies' speed while slowed, as a fraction of normal. */
  slow?: number;
  /** Hit points a second given to those inside the zone. */
  heal?: number;
}

export interface Role {
  id: RoleId; name: string; abilities: [Ability, Ability];
  /** What opens the role: a counter the server keeps (`acts` or `wins`), how many, and the line shown while it is shut. */
  need: { kind: 'acts' | 'wins'; key: string; count: number; verb: string; noun: readonly [string, string, string] };
}

export const ROLES: Record<RoleId, Role> = {
  singer: {
    id: 'singer', name: 'Караокіст',
    abilities: [
      { id: 'shout', name: 'Крик', text: 'Вороги поруч бігають удвічі повільніше', cooldown: 40_000, duration: 3000, radius: 5, slow: 0.5 },
      { id: 'echo', name: 'Відлуння', text: 'Вороги поруч видно крізь стіни', cooldown: 30_000, duration: 2000, radius: 10 },
    ],
    need: { kind: 'acts', key: 'song_sung', count: 25, verb: 'Доспівайте', noun: ['пісню', 'пісні', 'пісень'] },
  },
  barman: {
    id: 'barman', name: 'Бармен',
    abilities: [
      { id: 'cocktail', name: 'Коктейль', text: 'Зона, де всі свої лікуються', cooldown: 35_000, duration: 5000, radius: 3, heal: 8 },
      { id: 'bottle', name: 'Пляшка', text: 'Дим, крізь який не видно й не влучити', cooldown: 25_000, duration: 2000, radius: 2.5 },
    ],
    need: { kind: 'acts', key: 'served', count: 50, verb: 'Подайте точно за рецептом', noun: ['коктейль', 'коктейлі', 'коктейлів'] },
  },
  card: {
    id: 'card', name: 'Картяр',
    abilities: [
      { id: 'bluff', name: 'Блеф', text: 'Хибне тіло на радарі ворога', cooldown: 30_000, duration: 3000 },
      { id: 'trump', name: 'Козир', text: 'Наступний постріл б’є крізь дим і хибне тіло', cooldown: 45_000, duration: 1000 },
    ],
    need: { kind: 'acts', key: 'game_won', count: 50, verb: 'Вигравайте', noun: ['гру', 'гри', 'ігор'] },
  },
  billiard: {
    id: 'billiard', name: 'Більярдист',
    abilities: [
      { id: 'break', name: 'Розбій', text: 'Наступний постріл відбивається від першої стіни', cooldown: 20_000, duration: 6000 },
      { id: 'chalk', name: 'Крейда', text: 'Постріли без розкиду', cooldown: 35_000, duration: 4000 },
    ],
    need: { kind: 'wins', key: 'pool', count: 10, verb: 'Вигравайте у більярд', noun: ['раз', 'рази', 'разів'] },
  },
};
export const ROLE_IDS = Object.keys(ROLES) as RoleId[];
export const isRoleId = (v: unknown): v is RoleId => typeof v === 'string' && Object.hasOwn(ROLES, v);

/** How far a player is towards a role: what they have and what it takes. */
export function roleProgress(role: RoleId, s: PlayerStats): { have: number; need: number } {
  const n = ROLES[role].need;
  return { have: (n.kind === 'acts' ? s.acts[n.key] : s.wins[n.key]) ?? 0, need: n.count };
}
export function roleUnlocked(role: RoleId, s: PlayerStats): boolean {
  const { have, need } = roleProgress(role, s);
  return have >= need;
}
export const unlockedRoles = (s: PlayerStats): RoleId[] => ROLE_IDS.filter((r) => roleUnlocked(r, s));
/** The line on a shut role's card: what is left to do. */
export function roleLock(role: RoleId, s: PlayerStats): string {
  const n = ROLES[role].need, { have, need } = roleProgress(role, s);
  return `${n.verb}: ще ${need - have} з ${need} ${plural(need, n.noun)}`;
}

/** The role a player really gets: the one they asked for if it is open to them, none otherwise (they still play, with a pistol and a shotgun). */
export function resolveRole(want: unknown, s: PlayerStats): RoleId | null {
  return isRoleId(want) && roleUnlocked(want, s) ? want : null;
}
/** Roles for a whole team, in seat order: each role goes to the first seat that asked for it and may have it; a later seat asking for the same role gets none. */
export function assignRoles(wants: unknown[], stats: PlayerStats[]): (RoleId | null)[] {
  const taken = new Set<RoleId>();
  return wants.map((w, i) => {
    const r = resolveRole(w, stats[i]);
    if (!r || taken.has(r)) return null;
    taken.add(r);
    return r;
  });
}

/** Whether a player's ability is ready: `readyAt` is the moment the server let it be used again. */
export const abilityReady = (readyAt: number, now: number): boolean => now >= readyAt;
/** The ability in a role's slot (0 or 1), or null for no role or a slot that does not exist. */
export function abilityOf(role: RoleId | null, slot: number): Ability | null {
  return role && (slot === 0 || slot === 1) ? ROLES[role].abilities[slot] : null;
}
