/**
 * Which bib each player wears, for drawing their shirt: the side they're on in the
 * next match's team sheet once it's posted, otherwise the side they played last
 * time. Players with neither get no entry (shirts default to White).
 */
import { playedMatches } from "@/lib/scoring/rules";
import { nextDeadlineMatch } from "./ledger";
import type { LeagueState, MatchDay, Side } from "./types";

export function sidesOf(m: Pick<MatchDay, "draw"> | null | undefined): Record<string, Side> {
  const out: Record<string, Side> = {};
  if (!m?.draw) return out;
  for (const id of m.draw.teamA) out[id] = "A";
  for (const id of m.draw.teamB) out[id] = "B";
  return out;
}

export function currentSides(state: LeagueState, now = new Date()): Record<string, Side> {
  const last = [...playedMatches(state.matchDays)].sort((a, b) => b.kickoffAt.localeCompare(a.kickoffAt))[0];
  return { ...sidesOf(last), ...sidesOf(nextDeadlineMatch(state, now)) };
}
