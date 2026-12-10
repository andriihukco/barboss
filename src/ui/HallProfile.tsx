import './raid.css';

/** In front of a portrait in the hall of fame: one button that opens that player's profile. */
export function HallProfile({ nick, loading = false, onOpen }: { nick: string; loading?: boolean; onOpen: () => void }) {
  return <button className="hud-key raid-door hall-profile" onClick={onOpen} disabled={loading} aria-busy={loading} aria-label={`Профіль гравця ${nick}`}>{loading ? 'Відкриваю…' : `Профіль: ${nick}`}</button>;
}
