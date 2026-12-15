/** The state of the line to the bar, as the player is told it. */
export type Link = 'on' | 'lost' | 'expired' | 'blocked';

/** What a closed socket means. Everything that is not a decision of the server is a fault of the line, and is tried again. */
export function closed(code: number): 'retry' | 'elsewhere' | 'taken' | 'reset' | 'expired' | 'blocked' {
  return code === 4006 ? 'elsewhere' : code === 4002 ? 'taken' : code === 4005 ? 'reset' : code === 4001 ? 'expired' : code === 4003 ? 'blocked' : 'retry';
}

/** Silence after which the server is asked for a sign of life, how long it has to answer, and how long a new connection may take. */
export const QUIET = 10_000, ANSWER = 6000, OPENING = 12_000;
/** A longer pause between two looks means the page was asleep: the time it slept proves nothing about the line. */
const ASLEEP = 3000;

/** Notices a line that died without a word: a phone that left the Wi-Fi gets no close event for minutes. */
export class Pulse {
  private heard = 0; private asked = 0; private opened = 0; private looked = 0;
  open(now: number): void { this.opened = this.looked = now; this.asked = 0; }
  /** Anything at all came from the server. */
  hear(now: number): void { this.heard = now; this.asked = this.opened = 0; }
  /** The browser says the network is gone: do not wait for the silence. */
  doubt(): void { this.heard = 0; }
  look(now: number): 'ok' | 'ask' | 'dead' {
    const slept = now - this.looked > ASLEEP; this.looked = now;
    if (this.opened) { if (slept) this.opened = now; return now - this.opened > OPENING ? 'dead' : 'ok'; }
    if (this.asked && !slept) return now - this.asked > ANSWER ? 'dead' : 'ok';
    if (!this.asked && now - this.heard <= QUIET) return 'ok';
    this.asked = now;
    return 'ask';
  }
}
