/**
 * Room activities and interactions
 * Handles all playable games and activities within rooms
 */

export type ActivityType = 'billiards' | 'air-hockey' | 'arcade-machine' | 'pinball' | 'claw-crane' | 'dining';

export interface Activity {
  id: string;
  name: string;
  type: ActivityType;
  description: string;
  rewards?: ActivityReward[];
  minPlayers?: number;
  maxPlayers?: number;
  duration?: number; // in seconds
}

export interface ActivityReward {
  kind: 'fun' | 'social' | 'money';
  amount: number;
  chance?: number; // 0-1, defaults to 1
}

/** Activity definitions from rooms */
export const ROOM_ACTIVITIES: Record<string, Activity> = {
  // Kitchen activities
  prepare: {
    id: 'prepare',
    name: 'Готувати їжу',
    type: 'dining',
    description: 'Приготуйте їжу на кухні',
    rewards: [{ kind: 'fun', amount: 10 }, { kind: 'social', amount: 5 }],
    duration: 60,
  },
  dine: {
    id: 'dine',
    name: 'Пообідати',
    type: 'dining',
    description: 'Поділіться їжею зі знайомими',
    rewards: [{ kind: 'fun', amount: 15 }, { kind: 'social', amount: 20 }],
    minPlayers: 2,
    duration: 120,
  },

  // Playroom activities
  pool: {
    id: 'pool',
    name: 'Гра в більярд',
    type: 'billiards',
    description: 'Класична гра в більярд',
    rewards: [{ kind: 'fun', amount: 20 }, { kind: 'social', amount: 15 }],
    minPlayers: 2,
    maxPlayers: 4,
    duration: 300,
  },
  'air-hockey': {
    id: 'air-hockey',
    name: 'Аер-хокей',
    type: 'air-hockey',
    description: 'Швидка гра аер-хокею',
    rewards: [{ kind: 'fun', amount: 18 }, { kind: 'social', amount: 12 }],
    minPlayers: 2,
    maxPlayers: 2,
    duration: 180,
  },
  claw: {
    id: 'claw',
    name: 'Клешня',
    type: 'claw-crane',
    description: 'Гра з клешнею для призів',
    rewards: [{ kind: 'fun', amount: 12 }, { kind: 'money', amount: -1, chance: 0.3 }],
    maxPlayers: 1,
    duration: 60,
  },
  pinball: {
    id: 'pinball',
    name: 'Пінбол',
    type: 'pinball',
    description: 'Класичний пінбол',
    rewards: [{ kind: 'fun', amount: 16 }],
    maxPlayers: 2,
    duration: 240,
  },

  // Billiards room activities
  'pool-1': {
    id: 'pool-1',
    name: 'Гра в більярд',
    type: 'billiards',
    description: 'Класична гра в більярд - Стіл 1',
    rewards: [{ kind: 'fun', amount: 20 }, { kind: 'social', amount: 15 }],
    minPlayers: 2,
    maxPlayers: 4,
    duration: 300,
  },
  'pool-2': {
    id: 'pool-2',
    name: 'Гра в більярд',
    type: 'billiards',
    description: 'Класична гра в більярд - Стіл 2',
    rewards: [{ kind: 'fun', amount: 20 }, { kind: 'social', amount: 15 }],
    minPlayers: 2,
    maxPlayers: 4,
    duration: 300,
  },
  'pool-3': {
    id: 'pool-3',
    name: 'Гра в більярд',
    type: 'billiards',
    description: 'Класична гра в більярд - Стіл 3',
    rewards: [{ kind: 'fun', amount: 20 }, { kind: 'social', amount: 15 }],
    minPlayers: 2,
    maxPlayers: 4,
    duration: 300,
  },
  'pool-4': {
    id: 'pool-4',
    name: 'Гра в більярд',
    type: 'billiards',
    description: 'Класична гра в більярд - Стіл 4',
    rewards: [{ kind: 'fun', amount: 20 }, { kind: 'social', amount: 15 }],
    minPlayers: 2,
    maxPlayers: 4,
    duration: 300,
  },
  foosball: {
    id: 'foosball',
    name: 'Настільний футбол',
    type: 'billiards',
    description: 'Гра в настільний футбол',
    rewards: [{ kind: 'fun', amount: 18 }, { kind: 'social', amount: 18 }],
    minPlayers: 2,
    maxPlayers: 4,
    duration: 240,
  },

  // Arcade room activities
  'arcade-1': {
    id: 'arcade-1',
    name: 'Аркадна гра',
    type: 'arcade-machine',
    description: 'Класична аркадна гра - Кабіна 1',
    rewards: [{ kind: 'fun', amount: 15 }],
    maxPlayers: 1,
    duration: 240,
  },
  'arcade-2': {
    id: 'arcade-2',
    name: 'Аркадна гра',
    type: 'arcade-machine',
    description: 'Класична аркадна гра - Кабіна 2',
    rewards: [{ kind: 'fun', amount: 15 }],
    maxPlayers: 1,
    duration: 240,
  },
  'arcade-3': {
    id: 'arcade-3',
    name: 'Аркадна гра',
    type: 'arcade-machine',
    description: 'Класична аркадна гра - Кабіна 3',
    rewards: [{ kind: 'fun', amount: 15 }],
    maxPlayers: 1,
    duration: 240,
  },
  'arcade-4': {
    id: 'arcade-4',
    name: 'Аркадна гра',
    type: 'arcade-machine',
    description: 'Класична аркадна гра - Кабіна 4',
    rewards: [{ kind: 'fun', amount: 15 }],
    maxPlayers: 1,
    duration: 240,
  },
  'arcade-5': {
    id: 'arcade-5',
    name: 'Аркадна гра',
    type: 'arcade-machine',
    description: 'Класична аркадна гра - Кабіна 5',
    rewards: [{ kind: 'fun', amount: 15 }],
    maxPlayers: 1,
    duration: 240,
  },
  'arcade-6': {
    id: 'arcade-6',
    name: 'Аркадна гра',
    type: 'arcade-machine',
    description: 'Класична аркадна гра - Кабіна 6',
    rewards: [{ kind: 'fun', amount: 15 }],
    maxPlayers: 1,
    duration: 240,
  },
  'arcade-7': {
    id: 'arcade-7',
    name: 'Аркадна гра',
    type: 'arcade-machine',
    description: 'Класична аркадна гра - Кабіна 7',
    rewards: [{ kind: 'fun', amount: 15 }],
    maxPlayers: 1,
    duration: 240,
  },
  'arcade-8': {
    id: 'arcade-8',
    name: 'Аркадна гра',
    type: 'arcade-machine',
    description: 'Класична аркадна гра - Кабіна 8',
    rewards: [{ kind: 'fun', amount: 15 }],
    maxPlayers: 1,
    duration: 240,
  },
  'arcade-9': {
    id: 'arcade-9',
    name: 'Аркадна гра',
    type: 'arcade-machine',
    description: 'Класична аркадна гра - Кабіна 9',
    rewards: [{ kind: 'fun', amount: 15 }],
    maxPlayers: 1,
    duration: 240,
  },
  'claw-1': {
    id: 'claw-1',
    name: 'Клешня',
    type: 'claw-crane',
    description: 'Гра з клешнею для призів - Кран 1',
    rewards: [{ kind: 'fun', amount: 12 }, { kind: 'money', amount: -1, chance: 0.3 }],
    maxPlayers: 1,
    duration: 60,
  },
  'claw-2': {
    id: 'claw-2',
    name: 'Клешня',
    type: 'claw-crane',
    description: 'Гра з клешнею для призів - Кран 2',
    rewards: [{ kind: 'fun', amount: 12 }, { kind: 'money', amount: -1, chance: 0.3 }],
    maxPlayers: 1,
    duration: 60,
  },
  'claw-3': {
    id: 'claw-3',
    name: 'Клешня',
    type: 'claw-crane',
    description: 'Гра з клешнею для призів - Кран 3',
    rewards: [{ kind: 'fun', amount: 12 }, { kind: 'money', amount: -1, chance: 0.3 }],
    maxPlayers: 1,
    duration: 60,
  },
};

/**
 * Get activity by ID
 */
export function getActivity(id: string): Activity | undefined {
  return ROOM_ACTIVITIES[id];
}

/**
 * Get all activities for a room
 */
export function getActivitiesByRoom(roomId: string): Activity[] {
  return Object.values(ROOM_ACTIVITIES).filter((a) => a.id.startsWith(roomId));
}

/**
 * Calculate total rewards for an activity
 */
export function calculateActivityRewards(activity: Activity): Record<ActivityReward['kind'], number> {
  const rewards = { fun: 0, social: 0, money: 0 };
  if (activity.rewards) {
    for (const reward of activity.rewards) {
      const chance = reward.chance ?? 1;
      if (Math.random() < chance) {
        rewards[reward.kind] += reward.amount;
      }
    }
  }
  return rewards;
}
