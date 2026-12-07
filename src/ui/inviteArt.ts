import type { Appearance } from '../models/look';
import { petName } from '../models/pets';
import { TRAITS } from '../models/profile';
import type { Inviter } from '../net/invite';
import { ready, shoot, shotKey, type Subject } from '../scene/studio';

export const CARD_W = 1200, CARD_H = 630;
/** The server refuses anything bigger. */
export const CARD_MAX = 480_000;
const traitOf = (id: string) => TRAITS.find(([t]) => t === id)?.[1] ?? '';

/** The pet's line on a card: its name when it has one, its kind otherwise. Empty without a pet. */
export const petLine = (look?: Pick<Appearance, 'pet' | 'petName'>): string => {
  const kind = petName(look?.pet ?? '');
  return look?.pet && kind ? `Улюбленець ${look.petName?.trim() || kind.toLowerCase()}` : '';
};

/** The numbers shown as pills on a friend link: aura first, then the pet, friends who came, city and character when the player shares them. */
export const invitePills = (i: Pick<Inviter, 'aura' | 'joined' | 'city' | 'trait'> & { appearance?: Appearance }): string[] => {
  const pet = petLine(i.appearance);
  return [`Аура ${i.aura}`, ...(pet ? [pet] : []), ...(i.joined ? [`Запросив друзів ${i.joined}`] : []), ...(i.city ? [i.city] : []), ...(traitOf(i.trait) ? [traitOf(i.trait)] : [])];
};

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
/** The game's own shape: a box with its corners cut off, like every button and pill in the bar. */
function cut(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number): void {
  g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x + c, y + h); g.lineTo(x, y + h - c); g.lineTo(x, y + c); g.closePath();
}
function poly(g: CanvasRenderingContext2D, colour: string, pts: number[]): void {
  g.fillStyle = colour; g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath(); g.fill();
}

/** What every card shares: the faceted wall, the host with their pet on the left, the name of the bar on top. Returns the left edge of the text. */
async function frame(g: CanvasRenderingContext2D, look: Appearance): Promise<number> {
  const [hero, pet] = await Promise.all([
    picture({ look, frame: 'outfit', scale: 3 }),
    look.pet ? picture({ pet: look.pet, wear: { hat: look.petHat, scarf: look.petScarf, coat: look.petCoat } }) : Promise.resolve(null),
  ]);
  try { await document.fonts.load(`900 80px ${FONT}`); } catch { /* the system font is fine */ }
  // Flat facets only: they keep the PNG small and look like the bar's low-poly walls.
  g.fillStyle = '#1a1a1c'; g.fillRect(0, 0, CARD_W, CARD_H);
  poly(g, '#211416', [540, 0, CARD_W, 0, CARD_W, 260]);
  poly(g, '#1f1b1d', [CARD_W, 260, CARD_W, CARD_H, 860, CARD_H]);
  poly(g, '#2a1217', [0, 0, 520, 0, 330, CARD_H, 0, CARD_H]);
  poly(g, '#33161c', [0, 0, 300, 0, 0, 330]);
  poly(g, '#240f13', [0, 330, 330, CARD_H, 0, CARD_H]);
  poly(g, '#b3123d', [520, 0, 540, 0, 350, CARD_H, 330, CARD_H]);
  if (hero) { const h = 590, w = (hero.width / hero.height) * h; g.drawImage(hero, 190 - w / 2 + (pet ? 10 : 40), CARD_H - h - 20, w, h); }
  if (pet) { const h = 230, w = (pet.width / pet.height) * h; g.drawImage(pet, 330 - w / 2, CARD_H - h - 16, w, h); }
  const x = 600;
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#f1c86b'; g.font = `900 34px ${FONT}`; g.fillText('B A R B O S S', x, 96);
  return x;
}
/** Pills in up to two rows; a pill that does not fit is left out. The first is gold. */
function pills(g: CanvasRenderingContext2D, x: number, list: string[]): void {
  const right = CARD_W - 60;
  let px = x, py = 330, row = 0;
  g.font = `800 34px ${FONT}`;
  list.forEach((text, i) => {
    const w = g.measureText(text).width + 48;
    if (px + w > right) { if (row === 1 || w > right - x) return; px = x; py += 72; row++; }
    g.fillStyle = i === 0 ? '#e2a93b' : '#3a3a40'; cut(g, px, py, w, 56, 12); g.fill();
    g.fillStyle = i === 0 ? '#1a1a1c' : '#faf8f5'; g.fillText(text, px + 24, py + 39);
    px += w + 14;
  });
}
/** The button the friend will press, with the address beside it. */
function button(g: CanvasRenderingContext2D, x: number, label: string): void {
  g.font = `900 38px ${FONT}`;
  const w = g.measureText(label).width + 108;
  g.fillStyle = '#7a0c2a'; cut(g, x, 506, w, 76, 16); g.fill();
  g.fillStyle = '#b3123d'; cut(g, x, 500, w, 72, 16); g.fill();
  g.fillStyle = '#fff'; g.fillText(label, x + 54, 549);
  g.fillStyle = '#d8d2c8'; g.font = `700 32px ${FONT}`; g.fillText('barboss.bar', x + w + 40, 547);
}
async function finish(c: HTMLCanvasElement): Promise<Blob | null> {
  const blob = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/png'));
  return blob && blob.size <= CARD_MAX ? blob : null;
}
function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas'); c.width = CARD_W; c.height = CARD_H;
  return [c, c.getContext('2d')];
}

/** Draws the card that messengers show for a friend link (1200 by 630): the hero and their pet, the name, the pills. Null if the picture could not be made. */
export async function drawInviteCard(who: Inviter): Promise<Blob | null> {
  const [c, g] = canvas();
  if (!g) return null;
  const x = await frame(g, who.appearance), right = CARD_W - 60;
  g.fillStyle = '#faf8f5'; g.font = `900 92px ${FONT}`; g.fillText(fit(g, who.nick, right - x), x, 205);
  g.fillStyle = '#d8d2c8'; g.font = `700 42px ${FONT}`; g.fillText('запрошує тебе у бар', x, 270);
  pills(g, x, invitePills(who));
  button(g, x, 'Зайти в бар');
  return finish(c);
}

/** What a game link's card says: the game, the host, and who can play. */
export interface GameInvite { nick: string; look: Appearance; title: string; /** «Гра на двох», «2–6 гравців». */ players: string; /** A table that gathers people, not a game for two. */ table: boolean }
/** Draws the card that messengers show for a game link: the game's name in big letters, who calls, and the host with their pet. */
export async function drawGameCard(i: GameInvite): Promise<Blob | null> {
  const [c, g] = canvas();
  if (!g) return null;
  const x = await frame(g, i.look), right = CARD_W - 60;
  g.fillStyle = '#d8d2c8'; g.font = `800 40px ${FONT}`; g.fillText(fit(g, `${i.nick} ${i.table ? 'збирає стіл' : 'кличе зіграти'}`, right - x), x, 160);
  g.fillStyle = '#faf8f5';
  // The title gets a little smaller to stay on one line; a long one takes two lines rather than shrinking out of sight.
  const size = [84, 74, 66].find((px) => { g.font = `900 ${px}px ${FONT}`; return g.measureText(i.title).width <= right - x; });
  if (size) g.fillText(i.title, x, 262);
  else { const words = i.title.split(' '), half = Math.ceil(words.length / 2); g.font = `900 64px ${FONT}`; g.fillText(fit(g, words.slice(0, half).join(' '), right - x), x, 232); g.fillText(fit(g, words.slice(half).join(' '), right - x), x, 300); }
  pills(g, x, [i.players, ...(petLine(i.look) ? [petLine(i.look)] : []), 'Просто в браузері']);
  button(g, x, i.table ? 'Сісти за стіл' : 'Зіграти');
  return finish(c);
}
