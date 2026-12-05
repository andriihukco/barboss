/** The same ribbon as on the big screen, laid over the game for everyone in the hall: who sings what, and the count-in as one big number. */
export function SongRibbon({ name, title, artist, count }: { name: string; title: string; artist: string; count: number }) {
  return (
    <div className="song-ribbon" role="status" aria-live="polite">
      {count > 0 && <b key={count} className="song-count" aria-label={`Пісня почнеться за ${count}`}>{count}</b>}
      <div className="song-band">
        <span className="song-tag">🎤 Співає</span>
        <b className="song-name">{name}</b>
        <span className="song-title">{title} · {artist}</span>
      </div>
    </div>
  );
}
