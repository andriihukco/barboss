/** Seconds of count-in between locking in a song and the first note: none, the song starts at once and fades in. */
export const LEAD = 0;
/** Seconds the song takes to fade in from silence. */
export const FADE_IN = 2;
/** How long the singer's name stays on the screen after the song begins. */
export const RIBBON_AFTER = 4;

const ease = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;

/** The card laid over the singer's close-up on the big screen, like a TV show intro: a ribbon sliding in from the left with the singer and the song, and the count in a corner.
 *  The canvas is transparent where nothing is drawn. `age` is seconds since the intro began, `left` seconds still to wait for the song (0 once it plays). */
export function drawCard(c: CanvasRenderingContext2D, o: { name: string; title: string; artist: string; age: number; left: number }): void {
  c.clearRect(0, 0, 768, 432);
  const slide = (1 - ease(o.age / 0.55)) * -780, y = 292;
  c.save(); c.translate(slide, 0);
  // Ribbon: a navy facet with cut corners, a gold tag on top of it.
  c.fillStyle = 'rgba(11, 26, 69, 0.94)'; c.beginPath(); c.moveTo(0, y); c.lineTo(700, y); c.lineTo(736, y + 36); c.lineTo(736, y + 112); c.lineTo(0, y + 112); c.closePath(); c.fill();
  c.fillStyle = '#2563eb'; c.beginPath(); c.moveTo(0, y); c.lineTo(700, y); c.lineTo(712, y + 12); c.lineTo(0, y + 12); c.closePath(); c.fill();
  c.fillStyle = '#ffd66b'; c.beginPath(); c.moveTo(0, y - 30); c.lineTo(190, y - 30); c.lineTo(214, y); c.lineTo(0, y); c.closePath(); c.fill();
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.font = '900 20px Nunito, sans-serif'; c.fillStyle = '#0b1a45'; c.fillText('🎤 СПІВАЄ', 18, y - 14);
  const fit = (text: string, size: number, weight: number, max: number) => { do c.font = `${weight} ${size}px Nunito, sans-serif`; while (c.measureText(text).width > max && (size -= 2) > 14); };
  fit(o.name, 44, 900, 660); c.fillStyle = '#fff'; c.fillText(o.name, 22, y + 50);
  fit(`${o.title} · ${o.artist}`, 24, 800, 660); c.fillStyle = '#9ccaff'; c.fillText(`${o.title} · ${o.artist}`, 22, y + 90);
  c.restore();
  // The count: an octagon in the top right corner that pops on each number.
  if (o.left > 0) {
    const n = Math.ceil(o.left), pop = 1 + 0.35 * (1 - ease((n - o.left) / 0.35)), cx = 676, cy = 92, r = 62 * pop;
    c.fillStyle = 'rgba(11, 26, 69, 0.9)'; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    c.closePath(); c.fill(); c.lineWidth = 5; c.strokeStyle = '#ffd66b'; c.stroke();
    c.textAlign = 'center'; c.font = `900 ${Math.round(72 * pop)}px Nunito, sans-serif`; c.fillStyle = '#fff'; c.fillText(String(n), cx, cy + 4);
  }
}
