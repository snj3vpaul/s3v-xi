/**
 * The match clock. Pure. The clock starts by itself at the fixture's kick-off
 * (Thursday 10 pm Toronto); if the game actually started late or early, an
 * admin can restart it from the real kick-off (`MatchDay.clockStartedAt`).
 * This never moves the Pick 7 deadline, which stays at `kickoffAt`.
 */
import type { MatchDay } from "./types";

/** Minutes in a game (10 pm to 11 pm). Past this the clock shows stoppage, e.g. 60+3'. */
export const MATCH_MINUTES = 60;
/** After this many minutes from the start the clock stops counting (full time). */
export const CLOCK_LIMIT_MINUTES = 120;

export function clockStart(m: Pick<MatchDay, "kickoffAt" | "clockStartedAt">): Date {
  return new Date(m.clockStartedAt ?? m.kickoffAt);
}

/**
 * The match minute at `now`, football-style: 0:00–0:59 is the 1st minute.
 * null before the start and after CLOCK_LIMIT_MINUTES.
 */
export function matchMinute(m: Pick<MatchDay, "kickoffAt" | "clockStartedAt">, now: Date): number | null {
  const ms = now.getTime() - clockStart(m).getTime();
  if (ms < 0) return null;
  const minute = Math.floor(ms / 60_000) + 1;
  return minute > CLOCK_LIMIT_MINUTES ? null : minute;
}

/** "23′", or "60+3′" in stoppage. */
export function fmtMinute(minute: number): string {
  return minute > MATCH_MINUTES ? `${MATCH_MINUTES}+${minute - MATCH_MINUTES}′` : `${minute}′`;
}
