/**
 * Shots, shots on target and saves, from the live tally plus the scorecard's
 * goals. Pure; no points effect. A goal counts as a shot on target for its
 * scorer's side (own goals aren't shots). Deflected shots count for the shooter.
 */
import type { MatchDay, ShotOutcome, Side } from "./types";

export const SHOT_LABEL: Record<ShotOutcome, { button: string; line: string; hint: string }> = {
  goal: { button: "Goal", line: "goal", hint: "It went in. Pre-fills the scorecard with the minute" },
  off: { button: "Shot", line: "shot off target", hint: "Missed the target: wide, over or blocked" },
  on: { button: "Attempt on goal", line: "attempt on goal", hint: "On target but no goal and no save: post, bar, cleared off the line" },
  saved: { button: "Save", line: "saved", hint: "The keeper stopped it" },
};


export interface SideShots {
  shots: number;
  onTarget: number;
  goals: number;
  /** Saves made AGAINST this side's shots, i.e. by the other side's keeper. */
  saved: number;
}

export interface PlayerShots {
  playerId: string;
  shots: number;
  onTarget: number;
  goals: number;
  /** Saves this player made in goal. */
  saves: number;
}

const blank = (): SideShots => ({ shots: 0, onTarget: 0, goals: 0, saved: 0 });

/** Whether anyone tapped in shots for this match (otherwise the stats would only be the goals). */
export function hasShotLog(m: MatchDay): boolean {
  return (m.shots?.length ?? 0) > 0;
}

/** Shots per side for one match. */
export function matchShots(m: MatchDay): Record<Side, SideShots> {
  const out: Record<Side, SideShots> = { A: blank(), B: blank() };
  const played = m.status === "played";
  for (const s of m.shots ?? []) {
    // Once the scorecard is in, goals come from it (it may have been corrected).
    if (s.outcome === "goal" && played) continue;
    const t = out[s.side];
    t.shots++;
    if (s.outcome === "goal") t.goals++;
    if (s.outcome !== "off") t.onTarget++;
    if (s.outcome === "saved") t.saved++;
  }
  if (played) {
    for (const e of m.events) {
      if (e.kind === "own_goal") continue;
      const t = out[e.side];
      t.shots++;
      t.onTarget++;
      t.goals++;
    }
  }
  return out;
}

/**
 * Season totals per player, over the matches that have a shot log (so a
 * striker's conversion isn't flattered by weeks nobody counted shots).
 */
export function seasonShots(matches: readonly MatchDay[]): PlayerShots[] {
  const by = new Map<string, PlayerShots>();
  const get = (id: string) => {
    let p = by.get(id);
    if (!p) by.set(id, (p = { playerId: id, shots: 0, onTarget: 0, goals: 0, saves: 0 }));
    return p;
  };
  for (const m of matches) {
    if (!hasShotLog(m)) continue;
    for (const s of m.shots ?? []) {
      if (s.outcome === "goal" && m.status === "played") continue;
      if (s.shooterId) {
        const p = get(s.shooterId);
        p.shots++;
        if (s.outcome !== "off") p.onTarget++;
        if (s.outcome === "goal") p.goals++;
      }
      if (s.outcome === "saved" && s.keeperId) get(s.keeperId).saves++;
    }
    if (m.status !== "played") continue;
    for (const e of m.events) {
      if (e.kind === "own_goal" || !e.scorerId) continue;
      const p = get(e.scorerId);
      p.shots++;
      p.onTarget++;
      p.goals++;
    }
  }
  return [...by.values()];
}
