import type { Bid } from '../game/auction';
import { HOUSE_ADS, type Ad } from '../game/content';
import { picture, post, rpc, type ApiError } from './api';

/** Redraws the picture at a sensible size; this also drops location and other hidden data from photos. */
export async function shrink(file: File): Promise<Blob> {
  const im = await createImageBitmap(file).catch(() => { throw new Error('Це не схоже на картинку'); }), k = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement('canvas');
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Не вдалося обробити картинку'))), 'image/jpeg', 0.85));
}

const MESSAGES: Record<string, string> = { offline: 'Немає зв’язку з сервером', too_fast: 'Забагато картинок за сьогодні', low_bid: 'Хтось уже запропонував більше. Підніміть ставку', too_many_bids: 'Три ваші заявки ще на перевірці. Зачекайте на відповідь', blocked: 'Цей профіль заблоковано' };
export interface Draft { slot: number; title: string; subtitle: string; link_url: string; contact: string; amount: number; image: Blob | null }
export type MyBid = Pick<Bid, 'id' | 'slot' | 'title' | 'amount' | 'status' | 'note' | 'created_at' | 'ends_at' | 'views' | 'opens' | 'clicks'>;

const say = (e: ApiError) => { throw new Error(MESSAGES[e.code] ?? 'Перевірте поля заявки'); };
export const adStore = {
  async current(): Promise<Ad[]> {
    const list = await rpc<(Ad & { image: string | null })[]>('current_ads').catch(() => []);
    return HOUSE_ADS.map((h) => { const a = list.find((x) => x.slot === h.slot); return a ? { ...a, image_url: picture(a.image) } : h; });
  },
  async place({ image, ...d }: Draft): Promise<MyBid[]> {
    const id = image && (await post<{ id: string }>('ads/image', image).catch(() => { throw new Error('Картинка не завантажилася. Спробуйте ще раз'); })).id;
    return rpc<MyBid[]>('place_bid', { ...d, image: id }).catch(say);
  },
  mine: (): Promise<MyBid[]> => rpc<MyBid[]>('my_bids').catch(() => []),
  /** A person looked at the ad on the wall for a moment (`look`), or opened it (`open`). Counted once a day per person. */
  look: (slot: number, kind: 'look' | 'open'): void => void rpc('ad_look', { ad: slot, kind }).catch(() => undefined),
  click: (slot: number): void => void rpc('ad_click', { ad: slot }).catch(() => undefined),
};
