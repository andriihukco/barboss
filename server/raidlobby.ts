/** Teams and the queue for a raid, in the bar: who is with whom, who was asked, and when enough have waited. Held in memory like the halls. */
import type { RaidLobbyMsg, RaidMate } from '../src/game/raid/net';
import type { Member } from './halls';

/** An invitation is open this long. */
export const INVITE_TIME = 60_000;
/** Most people listed as possible guests. */
const NEAR = 30;

interface Team { lead: Member; people: Member[]; /** When the team joined the queue; 0 when it is not queued. */ at: number; /** Members (not the leader) who said they are ready. */ ready: Set<string> }

export interface LobbyHooks {
  /** Everybody in the hall of this player (the bar's), including them. */
  here: (m: Member) => Member[];
  /** Teams in the order they queued: take them into one raid. */
  start: (teams: Member[][], now: number) => void;
  /** The size of a team, how many teams make a raid, and how long the first queued team waits for more: they depend on the mode. */
  limits: () => { team: number; teams: number; wait: number; round?: boolean };
}

export class RaidLobby {
  private teams = new Set<Team>();
  private of = new Map<string, Team>();
  private asked = new Map<string, { team: Team; at: number }>();
  constructor(private hooks: LobbyHooks) {}

  /** The team a player stands in, if any. */
  teamOf(m: Member): Team | undefined { return this.of.get(m.id); }
  get queued(): number { return [...this.teams].filter((t) => t.at).length; }

  private mate = (m: Member): RaidMate => ({ id: m.id, nick: m.card.nick ?? 'Гість', look: m.look });
  /** A member of a team, with the ready check: the leader always counts as ready. */
  private member = (t: Team) => (m: Member): RaidMate => ({ ...this.mate(m), ready: m === t.lead || t.ready.has(m.id) });
  /** What a player is told: their team (if any), and an invitation waiting for them. */
  view(m: Member, now: number, extra: Partial<RaidLobbyMsg> = {}): RaidLobbyMsg {
    const t = this.of.get(m.id), ask = this.asked.get(m.id), q = [...this.teams].filter((x) => x.at).sort((a, b) => a.at - b.at);
    return {
      t: 'rt', on: true, you: m.id,
      team: t ? { lead: t.lead.id, members: t.people.map(this.member(t)), queued: !!t.at, wait: t.at ? Math.max(0, (q[0]?.at ?? t.at) + this.hooks.limits().wait - now) : 0, teams: q.length, size: this.hooks.limits().team } : null,
      invite: ask && now - ask.at < INVITE_TIME && this.teams.has(ask.team) ? { from: ask.team.lead.id, nick: ask.team.lead.card.nick ?? 'Гість' } : null,
      ...(this.hooks.limits().round ? { round: true } : {}),
      ...extra,
    };
  }
  /** Tells every member of a team (and the queued ones, whose wait and count may have changed). */
  private push(t: Team, now: number): void { for (const p of t.people) p.send(JSON.stringify(this.view(p, now))); }
  private pushQueue(now: number): void { for (const t of this.teams) if (t.at) this.push(t, now); }
  /** One player's own view again (the bar was entered, a note, a list of people to ask). */
  tell(m: Member, now: number, extra: Partial<RaidLobbyMsg> = {}): void { m.send(JSON.stringify(this.view(m, now, extra))); }

  private make(m: Member): Team {
    const t: Team = { lead: m, people: [m], at: 0, ready: new Set() };
    this.teams.add(t); this.of.set(m.id, t);
    return t;
  }

  /** What a browser asked: do is 'team', 'who', 'invite' (to), 'yes', 'no', 'queue', 'unqueue', 'kick' (to) or 'leave'. */
  ask(m: Member, p: { do?: unknown; to?: unknown }, now: number): void {
    switch (p.do) {
      case 'team': if (!this.of.has(m.id)) { this.make(m); } this.tell(m, now); break;
      case 'who': this.tell(m, now, { near: this.hooks.here(m).filter((o) => o !== m && !this.of.has(o.id)).slice(0, NEAR).map(this.mate) }); break;
      case 'invite': this.invite(m, String(p.to), now); break;
      case 'yes': this.answer(m, true, now); break;
      case 'no': this.answer(m, false, now); break;
      case 'queue': this.queue(m, now); break;
      case 'unqueue': { const t = this.of.get(m.id); if (t?.lead === m && t.at) { t.at = 0; this.push(t, now); this.pushQueue(now); } break; }
      case 'kick': this.kick(m, String(p.to), now); break;
      case 'ready': case 'unready': this.setReady(m, p.do === 'ready', now); break;
      case 'leave': this.drop(m, now); this.tell(m, now); break;
    }
  }
  private invite(m: Member, to: string, now: number): void {
    const t = this.of.get(m.id) ?? this.make(m), who = this.hooks.here(m).find((o) => o.id === to);
    if (t.lead !== m) return this.tell(m, now, { note: 'lead' });
    if (!who || who === m) return this.tell(m, now, { note: 'gone' });
    if (t.people.length >= this.hooks.limits().team || t.at) return this.tell(m, now, { note: 'full' });
    if (this.of.has(who.id) || (this.asked.get(who.id) && now - this.asked.get(who.id)!.at < INVITE_TIME)) return this.tell(m, now, { note: 'busy' });
    this.asked.set(who.id, { team: t, at: now });
    this.tell(who, now); this.tell(m, now);
  }
  private answer(m: Member, yes: boolean, now: number): void {
    const ask = this.asked.get(m.id);
    this.asked.delete(m.id);
    if (!ask) return this.tell(m, now);
    const t = ask.team;
    if (!yes) { this.tell(m, now); if (this.teams.has(t)) this.tell(t.lead, now, { note: 'declined' }); return; }
    if (now - ask.at >= INVITE_TIME || !this.teams.has(t)) return this.tell(m, now, { note: 'late' });
    if (t.people.length >= this.hooks.limits().team || t.at) return this.tell(m, now, { note: 'full' });
    if (this.of.has(m.id)) return this.tell(m, now);
    t.people.push(m); this.of.set(m.id, t);
    this.push(t, now);
  }
  /** A member says they are ready or not; the leader's word does not count and nothing changes once the team is queued. */
  private setReady(m: Member, on: boolean, now: number): void {
    const t = this.of.get(m.id);
    if (!t || t.lead === m || t.at) return this.tell(m, now);
    if (on) t.ready.add(m.id); else t.ready.delete(m.id);
    this.push(t, now);
  }
  private kick(m: Member, id: string, now: number): void {
    const t = this.of.get(m.id), o = t?.people.find((x) => x.id === id);
    if (!t || t.lead !== m || !o || o === m) return;
    this.drop(o, now); this.tell(o, now, { note: 'left' });
  }
  private queue(m: Member, now: number): void {
    const t = this.of.get(m.id) ?? this.make(m);
    if (t.lead !== m) return this.tell(m, now, { note: 'lead' });
    if (!t.at && t.people.some((o) => o !== m && !t.ready.has(o.id))) return this.tell(m, now, { note: 'unready' });
    if (!t.at) t.at = now;
    this.push(t, now); this.pushQueue(now);
    this.tick(now);
  }

  /** A player left the bar or the team (or the connection): the team goes on without them, or ends. */
  drop(m: Member, now = Date.now()): void {
    this.asked.delete(m.id);
    const t = this.of.get(m.id);
    if (!t) return;
    this.of.delete(m.id); t.ready.delete(m.id);
    t.people = t.people.filter((o) => o !== m);
    if (!t.people.length) { this.teams.delete(t); this.pushQueue(now); return; }
    if (t.lead === m) t.lead = t.people[0];
    this.push(t, now); this.pushQueue(now);
  }

  /** The raid starts when four teams are queued or the first of them has waited long enough. */
  tick(now: number): void {
    const q = [...this.teams].filter((t) => t.at).sort((a, b) => a.at - b.at);
    const lim = this.hooks.limits();
    if (!q.length || (q.length < lim.teams && now - q[0].at < lim.wait)) return;
    const go = q.slice(0, lim.teams);
    for (const t of go) { this.teams.delete(t); for (const p of t.people) this.of.delete(p.id); }
    for (const [id, a] of this.asked) if (go.includes(a.team)) this.asked.delete(id);
    this.hooks.start(go.map((t) => t.people), now);
    this.pushQueue(now);
  }
}
