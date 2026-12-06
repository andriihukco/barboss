import { TRAITS } from '../models/profile';
import type { Inviter } from '../net/invite';
import { ready, shoot, shotKey, type Subject } from '../scene/studio';

export const CARD_W = 1200, CARD_H = 630;
/** The server refuses anything bigger. */
export const CARD_MAX = 480_000;
const traitOf = (id: string) => TRAITS.find(([t]) => t === id)?.[1] ?? '';

/** The numbers shown as pills on a friend link: aura first, then friends who came, city and character when the player shares them. */
export const invitePills = (i: Pick<Inviter, 'aura' | 'joined' | 'city' | 'trait'>): string[] => [`Аура ${i.aura}`, ...(i.joined ? [`Запросив друзів ${i.joined}`] : []), ...(i.city ? [i.city] : []), ...(traitOf(i.trait) ? [traitOf(i.trait)] : [])];

const picture = (of: Subject): Promise<HTMLImageElement | null> => new Promise((done) => {
  const url = ready(shotKey(of)), show = (u: string) => { if (!u) return done(null); const img = new Image(); img.onload = () => done(img); img.onerror = () => done(null); img.src = u; };
  if (url) show(url); else shoot(of, show);
});

const FONT = 'Nunito, system-ui, sans-serif';
function fit(g: CanvasRenderingContext2D, text: string, width: number): string {
  if (g.measureText(text).width <= width) return text;
  let t = text; while (t.length > 1 && g.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t}…`;
}

/** Draws the card that messengers show for a friend link (1200 by 630): the hero, the name, the pills. Null if the picture could not be made. */
export async function drawInviteCard(who: Inviter): Promise<Blob | null> {
  const hero = await picture({ look: who.appearance, frame: 'outfit', scale: 3 });
  try { await document.fonts.load(`900 80px ${FONT}`); } catch { /* the system font is fine */ }
  const c = document.createElement('canvas'); c.width = CARD_W; c.height = CARD_H;
  const g = c.getContext('2d');
  if (!g) return null;
  // Flat shapes only: they keep the PNG small.
  g.fillStyle = '#1a1a1c'; g.fillRect(0, 0, CARD_W, CARD_H);
  g.fillStyle = '#2a1217'; g.beginPath(); g.moveTo(0, 0); g.lineTo(520, 0); g.lineTo(330, CARD_H); g.lineTo(0, CARD_H); g.fill();
  g.fillStyle = '#b3123d'; g.beginPath(); g.moveTo(520, 0); g.lineTo(540, 0); g.lineTo(350, CARD_H); g.lineTo(330, CARD_H); g.fill();
  if (hero) { const h = 590, w = (hero.width / hero.height) * h; g.drawImage(hero, 190 - w / 2 + 40, CARD_H - h - 20, w, h); }
  const x = 600, right = CARD_W - 60;
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#f1c86b'; g.font = `900 34px ${FONT}`; g.fillText('B A R B O S S', x, 96);
  g.fillStyle = '#faf8f5'; g.font = `900 92px ${FONT}`; g.fillText(fit(g, who.nick, right - x), x, 205);
  g.fillStyle = '#d8d2c8'; g.font = `700 42px ${FONT}`; g.fillText('запрошує тебе у бар', x, 270);
  let px = x, py = 330;
  g.font = `800 34px ${FONT}`;
  for (const text of invitePills(who)) {
    const w = g.measureText(text).width + 48;
    if (px + w > right) { px = x; py += 72; }
    g.fillStyle = px === x && py === 330 ? '#e2a93b' : '#3a3a40'; g.beginPath(); g.roundRect(px, py, w, 56, 28); g.fill();
    g.fillStyle = px === x && py === 330 ? '#1a1a1c' : '#faf8f5'; g.fillText(text, px + 24, py + 39);
    px += w + 14;
  }
  g.fillStyle = '#b3123d'; g.beginPath(); g.roundRect(x, 500, 330, 76, 20); g.fill();
  g.fillStyle = '#fff'; g.font = `900 38px ${FONT}`; g.fillText('Зайти в бар', x + 54, 551);
  g.fillStyle = '#d8d2c8'; g.font = `700 32px ${FONT}`; g.fillText('barboss.bar', x + 370, 549);
  const blob = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/png'));
  return blob && blob.size <= CARD_MAX ? blob : null;
}
