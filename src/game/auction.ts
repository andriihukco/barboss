/** Rules of the ad auction. The database enforces them; here are their names and what the admin may do next. */
export type BidStatus = 'pending' | 'approved' | 'paid' | 'live' | 'ended' | 'rejected';
export interface Bid { id: string; slot: number; title: string; subtitle: string; link_url: string | null; image_url?: string | null; image: string | null; contact: string; amount: number; status: BidStatus; note: string; created_at: string; ends_at: string | null; clicks: number; views: number; opens: number; details?: string; frames?: { title: string; subtitle: string; image: string | null }[] }
export interface Slot { slot: number; title: string; subtitle: string; min_bid: number; next_bid: number }

export const STATUS: Record<BidStatus, string> = { pending: 'На перевірці', approved: 'Схвалено, чекає оплати', paid: 'Оплачено, у черзі', live: 'Показується', ended: 'Завершено', rejected: 'Відхилено' };
export const STEPS: Record<BidStatus, [BidStatus, string][]> = { pending: [['approved', 'Схвалити'], ['rejected', 'Відхилити']], approved: [['paid', 'Оплату отримано'], ['rejected', 'Відхилити']], paid: [['ended', 'Скасувати']], live: [['ended', 'Зняти']], ended: [], rejected: [] };

/** House rules for ads, shown to the advertiser and checked again by the database. */
export const AD_RULES = [
  'Не більше 5 місць на одного рекламодавця одночасно: друге місце дешевше на 10%, третє на 15%, четверте на 20%, п’яте на 25%.',
  'Одна реклама може змінювати до 5 картинок: перша, а далі до чотирьох додаткових. Картинки змінюються кожні 8 секунд.',
  'Картинка має відповідати розміру місця (див. нижче). Менші за половину розміру не приймаємо.',
  'Посилання тільки https://. Опис до 400 знаків показується у вікні реклами, коротке посилання теж видно на стіні.',
  'Заборонено: казино й ставки, еротика, наркотики, зброя, фінансові піраміди, крипто, «швидкі гроші», 18+.',
  'Адміністратор перевіряє кожну рекламу до показу. Місце на 24 години займає найбільша оплачена ставка.',
];
export const AD_MAX_SLOTS = 5, AD_MAX_FRAMES = 5, AD_ROTATE_S = 8;
/** What to upload for a place of `w` × `h` metres: the long side is 1200 px, the other side keeps the shape. */
export const adSize = (w: number, h: number): [number, number] => { const k = 1200 / Math.max(w, h); return [Math.round(w * k), Math.round(h * k)]; };
