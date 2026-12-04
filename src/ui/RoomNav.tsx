
import { type RoomType, ALL_ROOMS } from '../game/rooms';

interface RoomNavProps {
  currentRoom: RoomType | null;
  onRoomSelect: (room: RoomType) => void;
  onClose: () => void;
}

/**
 * Room navigation UI
 * Displays available rooms and allows quick navigation
 */
export function RoomNav({ currentRoom, onRoomSelect, onClose }: RoomNavProps) {
  const roomsList: Array<{ id: RoomType; name: string; description: string }> = [
    {
      id: 'kitchen',
      name: ALL_ROOMS.kitchen.name,
      description: 'Fully equipped kitchen with dining area',
    },
    {
      id: 'playroom',
      name: ALL_ROOMS.playroom.name,
      description: 'Recreation room with billiards, air hockey, and arcade games',
    },
    {
      id: 'billiards',
      name: ALL_ROOMS.billiards.name,
      description: 'Dedicated billiards room with premium tables',
    },
    {
      id: 'arcade',
      name: ALL_ROOMS.arcade.name,
      description: 'Retro 80s arcade with classic games and prizes',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50">
      <div className="bg-gradient-to-b from-[#2a1712] to-[#1a0f0a] rounded-lg shadow-2xl p-6 max-w-md w-full mx-4">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-black text-cream">Кімнати</h2>
          <button
            onClick={onClose}
            className="text-cream hover:text-primary transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3">
          {roomsList.map((room) => (
            <button
              key={room.id}
              onClick={() => {
                onRoomSelect(room.id);
                onClose();
              }}
              className={`w-full text-left p-4 rounded-lg transition-all border-2 ${
                currentRoom === room.id
                  ? 'border-primary bg-primary/10'
                  : 'border-primary/30 hover:border-primary/60 hover:bg-primary/5'
              }`}
            >
              <div className="font-bold text-lg text-cream">{room.name}</div>
              <div className="text-sm text-cream/70 mt-1">{room.description}</div>
              {currentRoom === room.id && (
                <div className="text-xs text-primary mt-2 font-semibold">✓ Поточна кімната</div>
              )}
            </button>
          ))}
        </div>

        <div className="mt-6 p-4 bg-primary/10 rounded-lg border border-primary/30">
          <p className="text-sm text-cream/80">
            💡 Вуаліші в дверях кімнат для швидкої навігації. Ви можете виконувати дії й грати в ігри в кожній кімнаті.
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Quick room status bar for HUD
 */
interface RoomStatusProps {
  currentRoom: RoomType | null;
  onOpenNav: () => void;
}

export function RoomStatus({ currentRoom, onOpenNav }: RoomStatusProps) {
  const roomName = currentRoom ? ALL_ROOMS[currentRoom].name : 'Вулиця';

  return (
    <div className="absolute top-4 left-4 flex items-center gap-2 bg-black/60 px-4 py-2 rounded-lg border border-primary/30 cursor-pointer hover:border-primary/60 transition-colors" onClick={onOpenNav}>
      <div className="text-sm font-semibold text-cream">📍 {roomName}</div>
    </div>
  );
}
