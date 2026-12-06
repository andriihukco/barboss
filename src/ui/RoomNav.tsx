import { type RoomType, ALL_ROOMS } from '../game/rooms';
import { layer } from './tokens';

interface RoomNavProps {
  currentRoom: RoomType | null;
  onRoomSelect: (room: RoomType) => void;
  onClose: () => void;
}

const ORDER: RoomType[] = ['kitchen', 'playroom', 'billiards', 'arcade'];

/** The list of rooms; picking one walks the player there. */
export function RoomNav({ currentRoom, onRoomSelect, onClose }: RoomNavProps) {
  return (
    <div className="fixed inset-0 grid place-items-center bg-black/50" style={{ zIndex: layer.modal, padding: 'max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left))' }} role="dialog" aria-modal="true" aria-label="Кімнати">
      <div className="bg-gradient-to-b from-[#2a1712] to-[#1a0f0a] rounded-lg shadow-2xl p-6 max-w-md w-full">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-black text-cream">Кімнати</h2>
          <button onClick={onClose} className="text-cream hover:text-primary transition-colors min-w-11 min-h-11" aria-label="Закрити">✕</button>
        </div>

        <div className="space-y-3">
          {ORDER.map((id) => (
            <button
              key={id}
              onClick={() => { onRoomSelect(id); onClose(); }}
              aria-current={currentRoom === id ? 'true' : undefined}
              className={`w-full text-left p-4 rounded-lg transition-all border-2 ${currentRoom === id ? 'border-primary bg-primary/10' : 'border-primary/30 hover:border-primary/60 hover:bg-primary/5'}`}
            >
              <div className="font-bold text-lg text-cream">{ALL_ROOMS[id].name}</div>
              <div className="text-sm text-cream/70 mt-1">{ALL_ROOMS[id].description}</div>
              {currentRoom === id && <div className="text-xs text-primary mt-2 font-semibold">Ви тут</div>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface RoomStatusProps {
  currentRoom: RoomType | null;
  onOpenNav: () => void;
}

/** Where the player is now; a tap opens the list of rooms. */
export function RoomStatus({ currentRoom, onOpenNav }: RoomStatusProps) {
  const roomName = currentRoom ? ALL_ROOMS[currentRoom].name : 'Вулиця';
  return (
    <button type="button" className="absolute top-4 left-4 flex items-center gap-2 bg-black/60 px-4 py-2 min-h-11 rounded-lg border border-primary/30 hover:border-primary/60 transition-colors text-sm font-semibold text-cream" onClick={onOpenNav} aria-label={`${roomName}. Відкрити список кімнат`}>
      {roomName}
    </button>
  );
}
