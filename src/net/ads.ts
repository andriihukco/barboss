import type { Bid } from '../game/auction';
import { HOUSE_ADS, type Ad, type AdFrame } from '../game/content';
import { picture, post, rpc, type ApiError } from './api';

/** Redraws the picture to the shape of the ad place (`aspect` = width / height, cover-cropped) at a sensible size; this also drops location and other hidden data from photos. */
export async function shrink(file: File, aspect = 0, floor = 0): Promise<Blob> {
  const im = await createImageBitmap(file).catch(() => { throw new Error('Це не схоже на картинку'); });
  if (floor && Math.max(im.width, im.height) < floor) throw new Error(`Картинка замала: потрібно хоча б ${floor} пікселів по довшій стороні`);
  const k = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas');
  let sx = 0, sy = 0, sw = im.width, sh = im.height;
  if (aspect) { if (im.width / im.height > aspect) { sw = im.height * aspect; sx = (im.width - sw) / 2; } else { sh = im.width / aspect; sy = (im.height - sh) / 2; } }
  c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Не вдалося обробити картинку'))), 'image/jpeg', 0.85));
}

const MESSAGES: Record<string, string> = { offline: 'Немає зв’язку з сервером', too_fast: 'Забагато картинок за сьогодні', low_bid: 'Хтось уже запропонував більше. Підніміть ставку', too_many_bids: 'П’ять ваших заявок ще на перевірці. Зачекайте на відповідь', blocked: 'Цей профіль заблоковано', too_many_slots: 'Не більше 5 місць одночасно', banned_text: 'У тексті є слова, заборонені правилами реклами', too_many_frames: 'Не більше 5 картинок в одній рекламі' };
export interface Draft { slot: number; title: string; subtitle: string; link_url: string; contact: string; amount: number; image: Blob | null; details: string; frames: { title: string; subtitle: string; image: Blob | null }[] }
export type MyBid = Pick<Bid, 'id' | 'slot' | 'title' | 'amount' | 'status' | 'note' | 'created_at' | 'ends_at' | 'views' | 'opens' | 'clicks'>;

const say = (e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Перевірте поля заявки'); };
export const adStore = {
  async current(): Promise<Ad[]> {
    const list = await rpc<(Ad & { image: string | null; frames?: (AdFrame & { image: string | null })[] })[]>('current_ads').catch(() => []);
    return HOUSE_ADS.map((h) => { const a = list.find((x) => x.slot === h.slot); return a ? { ...a, image_url: picture(a.image), frames: (a.frames ?? []).map((f) => ({ ...f, image_url: picture(f.image ?? null) })) } : h; });
  },
  async place({ image, frames, ...d }: Draft): Promise<MyBid[]> {
    const up = async (b: Blob | null) => b && (await post<{ id: string }>('ads/image', b).catch(() => { throw new Error('Картинка не завантажилася. Спробуйте ще раз'); })).id;
    const id = await up(image), list = [];
    for (const f of frames) list.push({ title: f.title, subtitle: f.subtitle, image: await up(f.image) });
    return rpc<MyBid[]>('place_bid', { ...d, image: id, frames: list }).catch(say);
  },
  mine: (): Promise<MyBid[]> => rpc<MyBid[]>('my_bids').catch(() => []),
  /** A person looked at the ad on the wall for a moment (`look`), or opened it (`open`). Counted once a day per person. */
  look: (slot: number, kind: 'look' | 'open'): void => void rpc('ad_look', { ad: slot, kind }).catch(() => undefined),
  click: (slot: number): void => void rpc('ad_click', { ad: slot }).catch(() => undefined),
};
