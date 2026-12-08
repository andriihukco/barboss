/**
 * A real player behind the first counter takes the others' drink orders. The server keeps the queue (server/halls.ts);
 * these are the shapes both sides speak.
 */
export interface BarOrder { id: string; name: string; drink: string }
/** To the one who ordered: in the line, to be bought the usual way, served (and paid), or refused by the till (`error`). */
export interface BarTicket { state: 'wait' | 'self' | 'served' | 'no'; drink: string; place?: number; by?: string; error?: string }
/** To the one who mixed: paid for, to be mixed again, the guest has gone, or the guest could not pay. */
export interface BarResult { state: 'ok' | 'redo' | 'gone' | 'no'; pay: number; perfect: boolean; name: string }
/** How long an order waits for the player behind the counter before the guest gets it the usual way, and the longest line. */
export const BAR_WAIT = 45_000, BAR_LINE = 8;
