/** Rules of the ad auction. The database enforces them; here are their names and what the admin may do next. */
export type BidStatus = 'pending' | 'approved' | 'paid' | 'live' | 'ended' | 'rejected';
export interface Bid { id: string; slot: number; title: string; subtitle: string; link_url: string | null; image_url?: string | null; image: string | null; contact: string; amount: number; status: BidStatus; note: string; created_at: string; ends_at: string | null; clicks: number; views: number; opens: number }
export interface Slot { slot: number; title: string; subtitle: string; min_bid: number; next_bid: number }

export const STATUS: Record<BidStatus, string> = { pending: 'На перевірці', approved: 'Схвалено, чекає оплати', paid: 'Оплачено, у черзі', live: 'Показується', ended: 'Завершено', rejected: 'Відхилено' };
export const STEPS: Record<BidStatus, [BidStatus, string][]> = { pending: [['approved', 'Схвалити'], ['rejected', 'Відхилити']], approved: [['paid', 'Оплату отримано'], ['rejected', 'Відхилити']], paid: [['ended', 'Скасувати']], live: [['ended', 'Зняти']], ended: [], rejected: [] };
