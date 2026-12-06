/** Writes down what the player says while the microphone is on, using the browser's own speech recognition. Where there is none, nothing happens. */
interface Recognition { lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null; start: () => void; stop: () => void }
type Maker = new () => Recognition;
const maker = (): Maker | null => { const w = window as unknown as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker }; return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null; };

export class Listener {
  private rec: Recognition | null = null;
  private want = false;
  /** `final` is false while the words are still being recognised: they may change, and come many times a second. */
  constructor(private onText: (text: string, final: boolean) => void, private onProblem: (why: string) => void = () => undefined) {}
  /** Whether this browser can write speech down at all. */
  static get available(): boolean { return maker() !== null; }
  start(): void {
    const Make = maker();
    if (!Make || this.want) return;
    this.want = true;
    const go = () => {
      const r = new Make(); r.lang = 'uk-UA'; r.continuous = true; r.interimResults = true;
      r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i], t = x[0]?.transcript.trim(); if (t) this.onText(t, x.isFinal); } };
      // The browser ends a session after a pause: begin again while the microphone is on, unless it was refused.
      r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.want = false; if (e.error !== 'no-speech' && e.error !== 'aborted') this.onProblem(e.error); };
      r.onend = () => { if (this.want) setTimeout(() => { if (this.want) { try { go(); } catch { this.want = false; } } }, 300); };
      this.rec = r; r.start();
    };
    try { go(); } catch { this.want = false; }
  }
  stop(): void { this.want = false; const r = this.rec; this.rec = null; if (r) { r.onend = null; try { r.stop(); } catch { /* already stopped */ } } }
}
