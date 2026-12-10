/** The rules of one match of the round mode, as a state machine with no bodies in it: phases, the plant and the defuse, who wins a round, the score,
 * the change of sides. The server feeds it what is happening (who is alive, who is holding the plant) and it says what changed. All numbers are here. */

export const ROUND = {
  /** Rounds a team needs, the most rounds there are, and after which round the sides change. */
  winScore: 7, maxRounds: 13, swapAfter: 6,
  /** People in a team at the start (bots make up the number). */
  team: 3,
  /** Milliseconds: frozen at the start of a round, the round itself, holding the plant, holding the defuse, the device's fuse, the pause after a round. */
  prep: 8_000, action: 90_000, plant: 4_000, defuse: 5_000, fuse: 40_000, post: 5_000,
} as const;

export type Team = 'a' | 'b';
export type Side = 'atk' | 'def';
export type Phase = 'prep' | 'action' | 'post' | 'done';
/** Why a round ended: the device went off, was defused, the time ran out (the defence wins), or one side was put out. */
export type RoundWhy = 'boom' | 'defused' | 'time_out' | 'eliminated';

/** Team `a` attacks in the first half and defends in the second; team `b` the other way round. */
export const sideOf = (team: Team, round: number): Side => ((round <= ROUND.swapAfter) === (team === 'a') ? 'atk' : 'def');
export const teamOn = (side: Side, round: number): Team => (sideOf('a', round) === side ? 'a' : 'b');

export interface RoundState {
  round: number; phase: Phase;
  /** When the phase ends, in ms on the server's clock. */
  end: number;
  score: Record<Team, number>;
  /** Milliseconds the plant has been held without a break, and by whom. */
  plant: number; plantBy: string;
  /** Where the device is and when it goes off, once it is down. */
  planted: { site: number; at: number; by: string } | null;
  defuse: number;
  /** The last round's result, kept through the pause after it. */
  winner: Side | null; why: RoundWhy | null;
  /** Set when a round ends in the match being decided. */
  matchWinner: Team | null;
}

export const newMatch = (now: number): RoundState => ({ round: 1, phase: 'prep', end: now + ROUND.prep, score: { a: 0, b: 0 }, plant: 0, plantBy: '', planted: null, defuse: 0, winner: null, why: null, matchWinner: null });

/** What the server sees at this moment: bodies alive on each side, who holds the plant on a site (an attacker standing on one), who holds the defuse. */
export interface RoundInput { atk: number; def: number; planter: { id: string; site: number } | null; defuser: { id: string } | null }

export type RoundEvent =
  | { t: 'action' }
  | { t: 'planting'; by: string; site: number } | { t: 'plant_stop' }
  | { t: 'planted'; by: string; site: number }
  | { t: 'defusing'; by: string } | { t: 'defuse_stop' }
  | { t: 'end'; winner: Side; why: RoundWhy; team: Team }
  | { t: 'next'; round: number; swap: boolean }
  | { t: 'done'; winner: Team };

function finish(s: RoundState, winner: Side, why: RoundWhy, now: number, out: RoundEvent[]): void {
  const team = teamOn(winner, s.round);
  s.score[team]++;
  s.phase = 'post'; s.end = now + ROUND.post; s.winner = winner; s.why = why;
  s.plant = 0; s.defuse = 0;
  if (s.score[team] >= ROUND.winScore || s.round >= ROUND.maxRounds) s.matchWinner = s.score.a === s.score.b ? team : s.score.a > s.score.b ? 'a' : 'b';
  out.push({ t: 'end', winner, why, team });
}

/** One step of `dt` seconds at `now`. Changes `s` and returns what happened, in order. */
export function stepRound(s: RoundState, inp: RoundInput, now: number, dt: number): RoundEvent[] {
  const out: RoundEvent[] = [], ms = dt * 1000;
  if (s.phase === 'prep') {
    if (now >= s.end) { s.phase = 'action'; s.end = now + ROUND.action; out.push({ t: 'action' }); }
  } else if (s.phase === 'action') {
    if (s.planted) {
      if (inp.def <= 0) return finish(s, 'atk', 'eliminated', now, out), out;
      if (inp.defuser) {
        if (s.defuse === 0) out.push({ t: 'defusing', by: inp.defuser.id });
        s.defuse += ms;
        if (s.defuse >= ROUND.defuse) return finish(s, 'def', 'defused', now, out), out;
      } else if (s.defuse > 0) { s.defuse = 0; out.push({ t: 'defuse_stop' }); }
      if (now >= s.planted.at) finish(s, 'atk', 'boom', now, out);
    } else {
      if (inp.def <= 0 && inp.atk <= 0) return finish(s, 'def', 'eliminated', now, out), out;
      if (inp.def <= 0) return finish(s, 'atk', 'eliminated', now, out), out;
      if (inp.atk <= 0) return finish(s, 'def', 'eliminated', now, out), out;
      const p = inp.planter;
      if (p) {
        if (s.plant === 0 || s.plantBy !== p.id) { s.plant = 0; s.plantBy = p.id; out.push({ t: 'planting', by: p.id, site: p.site }); }
        s.plant += ms;
        if (s.plant >= ROUND.plant) { s.planted = { site: p.site, at: now + ROUND.fuse, by: p.id }; s.plant = 0; out.push({ t: 'planted', by: p.id, site: p.site }); return out; }
      } else if (s.plant > 0) { s.plant = 0; s.plantBy = ''; out.push({ t: 'plant_stop' }); }
      if (now >= s.end) finish(s, 'def', 'time_out', now, out);
    }
  } else if (s.phase === 'post' && now >= s.end) {
    if (s.matchWinner) { s.phase = 'done'; out.push({ t: 'done', winner: s.matchWinner }); }
    else {
      s.round++; s.phase = 'prep'; s.end = now + ROUND.prep; s.plant = 0; s.plantBy = ''; s.planted = null; s.defuse = 0; s.winner = null; s.why = null;
      out.push({ t: 'next', round: s.round, swap: s.round === ROUND.swapAfter + 1 });
    }
  }
  return out;
}
