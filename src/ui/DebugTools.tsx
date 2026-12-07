import { useEffect, useState } from 'react';
import { REWARDS, type Reward } from '../game/content';
import { store } from '../net/store';
import type { Engine } from '../scene/Engine';
import type { Profile } from '../net/store';

interface DebugStats {
  fps: number;
  draws: number;
  triangles: number;
  guests: number;
  stage: number;
}

export function DebugTools({ engine, profile, onReward, onRefresh }: { engine: Engine; profile: Profile | null; onReward: (kind: Reward) => void; onRefresh: () => void }) {
  const [visible, setVisible] = useState(false);
  const [stats, setStats] = useState<DebugStats | null>(null);
  const [tab, setTab] = useState<'generator' | 'events' | 'stats' | 'scene' | 'death'>('generator');
  const [error, setError] = useState('');

  // Update stats periodically
  useEffect(() => {
    if (!visible) return;
    const interval = setInterval(() => {
      const s = engine.stats();
      setStats({
        fps: s.fps,
        draws: s.draws,
        triangles: s.triangles,
        guests: s.guests,
        stage: s.stage,
      });
    }, 500);
    return () => clearInterval(interval);
  }, [engine, visible]);

  if (!visible) {
    return (
      <button
        className="fixed bottom-20 right-4 z-50 h-12 w-12 rounded-full bg-purple-600 text-white font-bold text-xs hover:bg-purple-700 shadow-lg"
        onClick={() => setVisible(true)}
        title="Open debug tools (dev only)"
      >
        DBG
      </button>
    );
  }

  return (
    <aside className="fixed bottom-4 right-4 z-50 w-80 max-h-96 bg-black text-white rounded-lg shadow-2xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="bg-purple-700 p-3 flex justify-between items-center border-b border-purple-600">
        <h2 className="font-bold text-sm">DebugTools</h2>
        <button
          className="text-xs px-2 py-1 bg-purple-600 hover:bg-purple-800 rounded"
          onClick={() => setVisible(false)}
        >
          ✕
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-2 bg-gray-900 border-b border-gray-700">
        {(['generator', 'events', 'stats', 'scene', 'death'] as const).map((t) => (
          <button
            key={t}
            className={`text-xs px-2 py-1 rounded ${
              tab === t ? 'bg-purple-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
        {error && <div className="bg-red-900 text-red-200 p-2 rounded">{error}</div>}

        {tab === 'generator' && <GeneratorTab onReward={onReward} onRefresh={onRefresh} profile={profile} onError={setError} />}
        {tab === 'events' && <EventsTab engine={engine} onError={setError} />}
        {tab === 'stats' && stats && <StatsTab stats={stats} />}
        {tab === 'scene' && <SceneTab engine={engine} onError={setError} />}
        {tab === 'death' && <DeathTab engine={engine} />}
      </div>
    </aside>
  );
}

function GeneratorTab({ onReward, onRefresh, profile, onError }: { onReward: (kind: Reward) => void; onRefresh: () => void; profile: Profile | null; onError: (msg: string) => void }) {
  const [amount, setAmount] = useState(100);
  const [itemCount, setItemCount] = useState(5);

  const addMoney = async () => {
    try {
      onError('');
      const result = await store.topUp(amount);
      if (result) {
        onRefresh();
      }
    } catch (e) {
      onError((e as Error).message);
    }
  };

  const addItem = async (item: 'cigarettes' | 'snack' | 'coffee') => {
    try {
      onError('');
      for (let i = 0; i < itemCount; i++) {
        await store.use(item);
      }
    } catch (e) {
      onError((e as Error).message);
    }
  };

  return (
    <>
      <div>
        <label className="block font-bold mb-1">Add Money</label>
        <div className="flex gap-1">
          <input
            type="number"
            min="1"
            value={amount}
            onChange={(e) => setAmount(Math.max(1, Number(e.target.value)))}
            className="flex-1 bg-gray-700 px-2 py-1 rounded text-white"
          />
          <button className="bg-green-700 hover:bg-green-600 px-3 py-1 rounded" onClick={() => void addMoney()}>
            +₴
          </button>
        </div>
        <p className="text-gray-400 mt-1">Current: {profile?.wallet ?? 0} ₴</p>
      </div>

      <div>
        <label className="block font-bold mb-1">Give Items ({itemCount})</label>
        <input
          type="range"
          min="1"
          max="20"
          value={itemCount}
          onChange={(e) => setItemCount(Number(e.target.value))}
          className="w-full mb-2"
        />
        <div className="grid grid-cols-3 gap-1">
          <button className="bg-blue-700 hover:bg-blue-600 px-2 py-1 rounded" onClick={() => void addItem('cigarettes')}>
            🚬 Cigs
          </button>
          <button className="bg-orange-700 hover:bg-orange-600 px-2 py-1 rounded" onClick={() => void addItem('snack')}>
            🍪 Snack
          </button>
          <button className="bg-amber-700 hover:bg-amber-600 px-2 py-1 rounded" onClick={() => void addItem('coffee')}>
            ☕ Coffee
          </button>
        </div>
      </div>

      <div>
        <label className="block font-bold mb-1">Rewards</label>
        <div className="grid grid-cols-2 gap-1 text-xs">
          {(['dishes'] as const).map((reward) => (
            <button
              key={reward}
              className="bg-purple-700 hover:bg-purple-600 px-2 py-1 rounded"
              onClick={() => onReward(reward)}
            >
              +{REWARDS[reward]} - {reward}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

function DeathTab({ engine }: { engine: Engine }) {
  const run = (what: Parameters<Engine['trigger']>[0]) => () => engine.trigger(what);
  const btn = 'w-full text-left bg-gray-700 hover:bg-gray-600 px-2 py-2 rounded';
  return (
    <>
      <p className="text-gray-400">Death film and road triggers. The film can be skipped as usual; the stats screen follows it.</p>
      <button className={btn} onClick={run('car')}>Hit by a car now (film)</button>
      <button className={btn} onClick={run('wild')}>Send a wild car at me (puts you on the road)</button>
      <button className={btn} onClick={run('health')}>Health to zero (film)</button>
      <button className={btn} onClick={run('skip')}>Skip the film</button>
      <button className={btn} onClick={run('revive')}>Revive and play again</button>
    </>
  );
}

function EventsTab({ engine, onError }: { engine: Engine; onError: (msg: string) => void }) {
  const [spawnCount, setSpawnCount] = useState('5');

  const spawnVisitors = () => {
    try {
      onError('');
      const count = Number(spawnCount) || 5;
      engine.simulate(Math.max(1, Math.min(80, count)), null);
    } catch (e) {
      onError((e as Error).message);
    }
  };

  const resetGuests = () => {
    try {
      onError('');
      engine.simulate(null, null);
    } catch (e) {
      onError((e as Error).message);
    }
  };

  return (
    <>
      <div>
        <label className="block font-bold mb-1">Spawn Visitors</label>
        <div className="flex gap-1">
          <input
            type="number"
            min="1"
            max="80"
            value={spawnCount}
            onChange={(e) => setSpawnCount(e.target.value)}
            className="flex-1 bg-gray-700 px-2 py-1 rounded text-white"
            placeholder="Count"
          />
          <button
            className="bg-pink-700 hover:bg-pink-600 px-3 py-1 rounded"
            onClick={spawnVisitors}
          >
            Spawn
          </button>
        </div>
      </div>

      <div>
        <label className="block font-bold mb-1">Guest Presets</label>
        <div className="grid grid-cols-4 gap-1">
          {[5, 10, 24, 50, 80].map((count) => (
            <button
              key={count}
              className="bg-pink-700 hover:bg-pink-600 px-2 py-1 rounded text-xs"
              onClick={() => {
                try {
                  onError('');
                  engine.simulate(count, null);
                } catch (e) {
                  onError((e as Error).message);
                }
              }}
            >
              {count}
            </button>
          ))}
        </div>
      </div>

      <div>
        <button
          className="w-full bg-indigo-700 hover:bg-indigo-600 px-2 py-1 rounded"
          onClick={resetGuests}
        >
          Reset to Game State
        </button>
      </div>
    </>
  );
}

function StatsTab({ stats }: { stats: DebugStats }) {
  return (
    <div className="space-y-2">
      <div className="bg-gray-800 p-2 rounded">
        <p className="text-gray-400">FPS</p>
        <p className="text-lg font-bold text-green-400">{stats.fps}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-gray-800 p-2 rounded">
          <p className="text-gray-400">Draw Calls</p>
          <p className="font-bold">{stats.draws}</p>
        </div>
        <div className="bg-gray-800 p-2 rounded">
          <p className="text-gray-400">Triangles</p>
          <p className="font-bold">{(stats.triangles / 1000).toFixed(1)}k</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-gray-800 p-2 rounded">
          <p className="text-gray-400">Guests</p>
          <p className="font-bold">{stats.guests}</p>
        </div>
        <div className="bg-gray-800 p-2 rounded">
          <p className="text-gray-400">Hall Size</p>
          <p className="font-bold">{stats.stage + 1}</p>
        </div>
      </div>
    </div>
  );
}

function SceneTab({ engine, onError }: { engine: Engine; onError: (msg: string) => void }) {
  return (
    <div className="space-y-2">
      <div>
        <label className="block font-bold mb-1">Hall Sizes</label>
        <div className="grid grid-cols-2 gap-1">
          {[0, 1, 2, 3].map((size) => (
            <button
              key={size}
              className="bg-cyan-700 hover:bg-cyan-600 px-2 py-1 rounded"
              onClick={() => {
                try {
                  onError('');
                  engine.simulate(null, size);
                } catch (e) {
                  onError((e as Error).message);
                }
              }}
            >
              Hall {size + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-gray-800 p-2 rounded text-gray-400 text-xs">
        <p className="font-bold mb-1">Engine Info:</p>
        <p>Use TestPanel with ?test param for more options</p>
      </div>
    </div>
  );
}
