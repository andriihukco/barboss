import { post } from './api';

export interface VoiceMessage { from: string; kind: 'offer' | 'answer' | 'bye'; dir: 'in' | 'out'; sdp: string }
type Send = (m: Omit<VoiceMessage, 'from'> & { to: string }) => void;
/** Metres: how far a voice carries, and how many people one browser talks to. */
export const FAR = 9;
const MOST = 8;
/** Loudness that counts as speech, and how long the sign stays between words, in milliseconds. */
const LOUD = 0.015, HOLD = 600;
/** The player's own voice is reported under this name. */
export const ME = 'me';

/**
 * Live voices between browsers. Whoever speaks opens a one-way line to everybody near; listeners only answer.
 * So people can listen without a microphone, and nothing is sent while the microphone is off.
 */
export class Voice {
  private mic: MediaStream | null = null;
  private outs = new Map<string, { pc: RTCPeerConnection; since: number }>();
  private ins = new Map<string, { pc: RTCPeerConnection; audio: HTMLAudioElement }>();
  private wait = new Map<string, number>();
  private ice: Promise<RTCIceServer[]> | null = null;
  /** Players whose speakers are off: nobody opens a line to them. */
  private deafPeers = new Set<string>();
  private deaf = false;
  private timer = setInterval(() => this.tick(), 350);
  private ear = setInterval(() => this.listen(), 120);
  private heard = new Map<string, number>();
  private level = 0;
  private meter: { ctx: AudioContext; read: () => number } | null = null;
  private wake = () => { for (const { audio } of this.ins.values()) if (audio.paused) void audio.play().catch(() => undefined); };

  /**
   * `near` gives the distance to every player in the hall; `talks` reports who is heard now; `loudness` says how loud one player may be (the mixer and
   * their own slider) and whether the listener muted them. A muted player and the listener stop hearing each other.
   */
  constructor(private send: Send, private near: () => Map<string, number>, private talks: (id: string, on: boolean) => void, private loudness: (id: string) => { mute: boolean; gain: number } = () => ({ mute: false, gain: 1 })) { addEventListener('pointerdown', this.wake); }
  get on() { return !!this.mic; }
  /**
   * The people at one game table, wherever they stand. While a circle is set they hear only each other, at full volume and from any distance
   * (even from another hall), and nobody else is heard or answered: a call from outside the circle is refused.
   */
  private circle: Set<string> | null = null;
  setCircle(ids: readonly string[] | null): void { this.circle = ids?.length ? new Set(ids) : null; }
  private reach(): Map<string, number> { return this.circle ? new Map(Array.from(this.circle, (id): [string, number] => [id, 1.5])) : this.near(); }
  /** Own speakers: off drops every voice that comes in and refuses new ones. */
  setEar(on: boolean): void {
    this.deaf = !on;
    if (this.deaf) for (const id of [...this.ins.keys()]) { this.drop(id); this.send({ to: id, kind: 'bye', dir: 'in', sdp: '' }); }
    else this.wait.clear();
  }
  /** Somebody else switched their speakers off or on. */
  hear(id: string, ear: boolean): void { if (ear) { this.deafPeers.delete(id); this.wait.delete(id); } else { this.deafPeers.add(id); this.hang(id); } }
  private servers() { return (this.ice ??= post<RTCIceServer[]>('voice').catch(() => { this.ice = null; return []; })); }

  async start(): Promise<void> {
    if (!navigator.mediaDevices) throw new Error('Мікрофон працює лише через https');
    this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch((e: Error) => {
      throw new Error(e.name === 'NotFoundError' ? 'Мікрофон не знайдено. Підключіть його й спробуйте ще раз' : e.name === 'NotReadableError' ? 'Мікрофон зайнятий іншою програмою' : 'Мікрофон заблоковано. Натисніть на значок біля адреси сайту, дозвольте мікрофон і спробуйте ще раз');
    });
    const ctx = new AudioContext(), an = ctx.createAnalyser(), buf = new Float32Array(an.fftSize);
    ctx.createMediaStreamSource(this.mic).connect(an); void ctx.resume().catch(() => undefined);
    this.meter = { ctx, read: () => { an.getFloatTimeDomainData(buf); return Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length); } };
  }
  /** Who speaks right now, the player included. */
  private listen(): void {
    const now = performance.now(), hear = (id: string, level: number) => { if (level > LOUD) this.heard.set(id, now); this.talks(id, now - (this.heard.get(id) ?? -HOLD) < HOLD); };
    if (this.meter) { this.level = this.meter.read(); hear(ME, this.level); } else this.level = 0;
    for (const [id, i] of this.ins) hear(id, i.pc.getReceivers()[0]?.getSynchronizationSources?.()[0]?.audioLevel ?? 0);
  }
  stop(): void { void this.meter?.ctx.close(); this.meter = null; this.heard.delete(ME); this.talks(ME, false); for (const t of this.mic?.getTracks() ?? []) t.stop(); this.mic = null; for (const id of [...this.outs.keys()]) this.hang(id); }
  /** A mute takes effect at once, not at the next tick: both lines to that player close. Unmuting lets the next tick open them again. */
  mute(id: string, on: boolean): void {
    if (!on) { this.wait.delete(id); return; }
    if (this.ins.has(id)) this.send({ to: id, kind: 'bye', dir: 'in', sdp: '' });
    this.drop(id); this.hang(id);
  }
  /** Volumes follow a slider within the same frame instead of waiting for the tick. */
  volumes(): void {
    const near = this.reach();
    for (const [id, i] of this.ins) {
      const d = near.get(id), l = this.loudness(id);
      if (d === undefined) continue;
      const v = Math.min(1, Math.max(0, 1 - (d - 1.5) / FAR)) ** 1.5 * l.gain;
      // Phones that ignore volume (iOS) still honour muted, so a slider at zero is silence everywhere.
      i.audio.volume = Math.min(1, Math.max(0, v)); i.audio.muted = l.gain <= 0.001;
    }
  }
  private hang(id: string, tell = true): void { const o = this.outs.get(id); if (!o) return; o.pc.close(); this.outs.delete(id); if (tell) this.send({ to: id, kind: 'bye', dir: 'out', sdp: '' }); }
  private drop(id: string): void { const i = this.ins.get(id); if (!i) return; i.pc.close(); i.audio.srcObject = null; this.ins.delete(id); this.heard.delete(id); this.talks(id, false); }

  /** Waits for the network addresses, so that one message is enough. */
  private async ready(pc: RTCPeerConnection): Promise<string> {
    if (pc.iceGatheringState !== 'complete') await new Promise<void>((ok) => { const t = setTimeout(ok, 1500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
    return pc.localDescription?.sdp ?? '';
  }
  private async open(id: string): Promise<void> {
    const mic = this.mic!, iceServers = await this.servers();
    if (this.mic !== mic || this.outs.has(id)) return;
    const pc = new RTCPeerConnection({ iceServers });
    this.outs.set(id, { pc, since: performance.now() });
    const t = pc.addTransceiver(mic.getAudioTracks()[0], { direction: 'sendonly', streams: [mic] }), opus = RTCRtpSender.getCapabilities('audio')?.codecs.filter((c) => c.mimeType === 'audio/opus');
    if (opus?.length) t.setCodecPreferences?.(opus);
    await pc.setLocalDescription(await pc.createOffer());
    const sdp = await this.ready(pc);
    if (this.outs.get(id)?.pc === pc) this.send({ to: id, kind: 'offer', dir: 'out', sdp });
  }
  async receive(m: VoiceMessage): Promise<void> {
    if (m.kind === 'bye') { if (m.dir === 'out') this.drop(m.from); else { this.hang(m.from, false); this.wait.set(m.from, performance.now() + (this.circle?.has(m.from) ? 4000 : 60000)); } return; }
    if (m.kind === 'answer') { const o = this.outs.get(m.from); if (o?.pc.signalingState === 'have-local-offer') await o.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).catch(() => this.hang(m.from)); return; }
    if (this.loudness(m.from).mute || this.deaf || (this.circle && !this.circle.has(m.from))) return this.send({ to: m.from, kind: 'bye', dir: 'in', sdp: '' });
    this.drop(m.from);
    const pc = new RTCPeerConnection({ iceServers: await this.servers() }), audio = new Audio();
    this.ins.set(m.from, { pc, audio });
    pc.ontrack = (e) => { audio.srcObject = e.streams[0] ?? new MediaStream([e.track]); void audio.play().catch(() => undefined); };
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await pc.setLocalDescription(await pc.createAnswer());
      const sdp = await this.ready(pc);
      if (this.ins.get(m.from)?.pc === pc) this.send({ to: m.from, kind: 'answer', dir: 'in', sdp });
    } catch { this.drop(m.from); }
  }

  private tick(): void {
    const near = this.reach(), now = performance.now();
    for (const [id, i] of this.ins) {
      const d = near.get(id);
      if (d === undefined || i.pc.connectionState === 'failed') { this.drop(id); continue; }
      if (this.loudness(id).mute) { this.send({ to: id, kind: 'bye', dir: 'in', sdp: '' }); this.drop(id); }
    }
    this.volumes();
    for (const [id, o] of this.outs) {
      const d = near.get(id), stuck = o.pc.connectionState !== 'connected' && now - o.since > 12000;
      if (d === undefined || d > FAR + 2 || stuck || o.pc.connectionState === 'failed' || this.loudness(id).mute) { this.hang(id); if (stuck) this.wait.set(id, now + 15000); }
    }
    if (!this.mic || this.outs.size >= MOST) return;
    // One new line at a time, so moving about stays smooth.
    const next = [...near].filter(([id, d]) => d < FAR && !this.outs.has(id) && !this.loudness(id).mute && !this.deafPeers.has(id) && (this.wait.get(id) ?? 0) < now).sort((a, b) => a[1] - b[1])[0];
    if (next) void this.open(next[0]).catch(() => this.hang(next[0]));
  }
  close(): void { clearInterval(this.timer); clearInterval(this.ear); removeEventListener('pointerdown', this.wake); this.stop(); for (const id of [...this.ins.keys()]) this.drop(id); }
}
