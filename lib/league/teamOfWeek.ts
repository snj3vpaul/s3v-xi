/**
 * Team of the Week: for every played gameweek, the best seven by the points each
 * player banked that night, in a shape a manager could have picked (FORMATION_RANGE).
 *
 * Selection: fill each position's minimum with its best players, then the remaining
 * places with the best of everyone left, never past a position's maximum. With only
 * per-position limits and a fixed size, that greedy fill is the highest-scoring legal
 * seven. If a position has nobody to meet its minimum (nobody played there), the place
 * goes to the next best player instead, so there is always a seven if seven played.
 *
 * Ties: points, then goals, then assists, then name. Only players with a Pick 7
 * position are eligible. Pure: derived from the scoresheets on every request.
 */
import { CLUB, FORMATION_RANGE, POSITIONS, getPlayer, type Position } from "@/config/club";
import { playedMatches, scoreMatch, type PlayerMatchLine, type ScoringRules } from "@/lib/scoring/rules";
import { gameweeks } from "./gameweeks";
import { sidesOf } from "./sides";
import type { MatchDay, Side } from "./types";

export interface TotwPick {
  id: string;
  name: string;
  position: Position;
  points: number;
  goals: number;
  assists: number;
  motm: boolean;
  /** The bib they wore that night (White = A, Red = B), when the team sheet has them. */
  side?: Side;
}

export interface TeamOfWeek {
  gw: number;
  matchId: string;
  date: string;
  /** The seven, best first. */
  seven: TotwPick[];
  /** The seven grouped by position, in POSITIONS order (DEF first). */
  byPosition: Record<Position, TotwPick[]>;
  /** Highest scorer of the seven (first in `seven`). */
  star: TotwPick | null;
  total: number;
}

const better = (a: TotwPick, b: TotwPick) =>
  b.points - a.points || b.goals - a.goals || b.assists - a.assists || a.name.localeCompare(b.name);

/** Best legal seven from one match's lines. */
export function pickSeven(lines: Iterable<PlayerMatchLine>, size: number = CLUB.picksPerSelector): TotwPick[] {
  const pool: TotwPick[] = [];
  for (const l of lines) {
    const p = getPlayer(l.playerId);
    if (!p?.position) continue;
    pool.push({ id: p.id, name: p.name, position: p.position, points: l.points, goals: l.goals, assists: l.assists, motm: l.motm > 0 });
  }
  pool.sort(better);

  const chosen = new Set<string>();
  const count: Record<Position, number> = { DEF: 0, CM: 0, CAM: 0, ATT: 0 };
  const take = (x: TotwPick) => {
    chosen.add(x.id);
    count[x.position] += 1;
  };
  for (const pos of POSITIONS) {
    for (const x of pool) {
      if (count[pos] >= FORMATION_RANGE[pos].min || chosen.size >= size) break;
      if (x.position === pos) take(x);
    }
  }
  for (const x of pool) {
    if (chosen.size >= size) break;
    if (!chosen.has(x.id) && count[x.position] < FORMATION_RANGE[x.position].max) take(x);
  }
  return pool.filter((x) => chosen.has(x.id));
}

/** One Team of the Week per played gameweek, newest first. */
export function teamsOfTheWeek(matchDays: readonly MatchDay[], rules: ScoringRules): TeamOfWeek[] {
  const played = new Set(playedMatches([...matchDays]).map((m) => m.id));
  return gameweeks(matchDays)
    .filter((g) => played.has(g.match.id))
    .map(({ n, match }) => {
      const worn = sidesOf(match);
      const seven = pickSeven(scoreMatch(match, rules).values()).map((x) => (worn[x.id] ? { ...x, side: worn[x.id] } : x));
      const byPosition = Object.fromEntries(POSITIONS.map((p) => [p, seven.filter((x) => x.position === p)])) as Record<Position, TotwPick[]>;
      return { gw: n, matchId: match.id, date: match.date, seven, byPosition, star: seven[0] ?? null, total: seven.reduce((s, x) => s + x.points, 0) };
    })
    .reverse();
}
