/**
 * Squad news for managers: who's away for the next gameweek (take them out),
 * who's back since last week (pick them again), and trips coming up later.
 * Built from admin-set absences plus each week's own "out" flags. Pure.
 */
import { untilText } from "./absenceText";
import { absencesOn, nextDeadlineMatch, outForMatch, type OutFlag } from "./ledger";
import { gwOf } from "./gameweeks";
import type { Absence, AbsenceReason, LeagueState, MatchDay } from "./types";

export interface NewsItem {
  playerId: string;
  reason: AbsenceReason | null;
  /** "until Dec 14", "until further notice", or "" for a one-week flag. */
  until: string;
  note?: string;
}

export interface SquadNews {
  match: { id: string; date: string; gw: number | null } | null;
  /** Out for the next gameweek: managers should take them out. */
  away: NewsItem[];
  /** Out last gameweek, available for the next: managers can pick them again. */
  back: string[];
  /** Away later (starting after the next gameweek), soonest first. */
  later: (NewsItem & { from: string })[];
}


const item = (playerId: string, f: OutFlag): NewsItem => ({
  playerId,
  reason: f.reason ?? null,
  until: untilText(f.reason ? f.until : undefined),
  ...(f.note ? { note: f.note } : {}),
});

export function squadNews(state: LeagueState, now = new Date()): SquadNews {
  const next = nextDeadlineMatch(state, now);
  if (!next) return { match: null, away: [], back: [], later: [] };
  const out = outForMatch(state, next);
  const away = Object.entries(out)
    .map(([id, f]) => item(id, f))
    .sort((a, b) => a.playerId.localeCompare(b.playerId));

  // The fixture before the next one (played or not) is "last week".
  const prev: MatchDay | undefined = [...state.matchDays]
    .filter((m) => m.kickoffAt < next.kickoffAt)
    .sort((a, b) => b.kickoffAt.localeCompare(a.kickoffAt))[0];
  const wasOut = prev ? outForMatch(state, prev) : {};
  const back = Object.keys(wasOut).filter((id) => !out[id]).sort();

  const later = (state.absences ?? [])
    .filter((a: Absence) => a.from > next.date && !absencesOn(state, next.date)[a.playerId])
    .sort((a, b) => a.from.localeCompare(b.from))
    .slice(0, 6)
    .map((a) => ({ playerId: a.playerId, reason: a.reason, from: a.from, until: untilText(a.until), ...(a.note ? { note: a.note } : {}) }));

  return { match: { id: next.id, date: next.date, gw: gwOf(state.matchDays, next.id) }, away, back, later };
}
