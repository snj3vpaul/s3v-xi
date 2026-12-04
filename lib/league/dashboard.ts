import { ROSTER, getPlayer, type Position } from "@/config/club";
import { buildSelectorStandings, buildStandings, playedMatches, scoreline, type ScoringRules } from "@/lib/scoring/rules";
import type { GoalKind, LeagueState, MatchDay } from "./types";

/**
 * The league dashboard's numbers, in one pure function so every figure on the
 * page comes from the same window and the tests can check them without pixels.
 *
 * Question the page answers: who is winning, and who is moving?
 * Window: the whole season, or the last N played Thursdays (compared with the N before).
 */

export type DashRange = "season" | 4;

/** A number with the same figure for the window before, when there is one. */
export interface Kpi {
  value: number;
  prev: number | null;
}

export interface DashPlayer {
  id: string;
  name: string;
  position: Position | null;
  rank: number;
  sharedRank: boolean;
  points: number;
  goals: number;
  assists: number;
  /** Points on the latest Thursday in the window; null = didn't play it. */
  last: number | null;
  /** Points per Thursday in the window, oldest → newest (0 when absent). */
  series: number[];
}

export interface DashManager {
  id: string;
  rank: number;
  sharedRank: boolean;
  points: number;
  hits: number;
  picks: number;
  /** Points on the latest Thursday in the window; null = no seven that week. */
  last: number | null;
}

export interface DashShare {
  key: string;
  count: number;
}

export interface Dashboard {
  range: DashRange;
  /** Played Thursdays in the window, oldest → newest. */
  window: MatchDay[];
  /** Played Thursdays in the season. */
  seasonPlayed: number;
  goals: Kpi;
  goalsPerNight: Kpi;
  /** Players on the team sheet per night, averaged. */
  turnout: Kpi;
  /** Goals per Thursday in the window, for the sparkline. */
  goalSeries: number[];
  results: { A: number; B: number; draws: number };
  players: DashPlayer[];
  managers: DashManager[];
  goalTypes: DashShare[];
  goalsByPosition: DashShare[];
}

const KIND_ORDER: GoalKind[] = ["open_play", "header", "free_kick", "penalty", "deflection", "own_goal"];

const sum = (xs: number[]) => xs.reduce((t, x) => t + x, 0);
const avg = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);
const goalsIn = (m: MatchDay) => m.events.length;
const sheetSize = (m: MatchDay) => (m.draw ? m.draw.teamA.length + m.draw.teamB.length : 0);
/** One decimal, so a tile and its test agree on the same figure. */
const r1 = (n: number) => Math.round(n * 10) / 10;

export function buildDashboard(state: LeagueState, rules: ScoringRules, range: DashRange): Dashboard {
  const played = playedMatches(state.matchDays);
  const n = range === "season" ? played.length : range;
  const window = played.slice(-n);
  const before = range === "season" ? [] : played.slice(-2 * n, -n);
  const hasPrev = before.length === n && n > 0;

  const goalSeries = window.map(goalsIn);
  const sheets = window.filter((m) => m.draw).map(sheetSize);
  const prevSheets = before.filter((m) => m.draw).map(sheetSize);

  const results = { A: 0, B: 0, draws: 0 };
  for (const m of window) {
    if (m.noResult) continue;
    const s = scoreline(m.events);
    if (s.A > s.B) results.A++;
    else if (s.B > s.A) results.B++;
    else results.draws++;
  }

  const latest = window.at(-1) ?? null;
  const standings = buildStandings(window, ROSTER.map((p) => p.id), rules);
  const players: DashPlayer[] = standings
    .filter((r) => r.played > 0)
    .map((r) => ({
      id: r.playerId,
      name: getPlayer(r.playerId)?.name ?? r.playerId,
      position: getPlayer(r.playerId)?.position ?? null,
      rank: r.rank,
      sharedRank: r.sharedRank,
      points: r.points,
      goals: r.goals,
      assists: r.assists,
      last: latest && latest.id in r.perMatch ? r.perMatch[latest.id] : null,
      series: window.map((m) => r.perMatch[m.id] ?? 0),
    }));

  const lastRound = latest ? new Map(buildSelectorStandings([latest], rules).map((s) => [s.selectorId, s.points])) : new Map<string, number>();
  const managers: DashManager[] = buildSelectorStandings(window, rules).map((s) => ({
    id: s.selectorId,
    rank: s.rank,
    sharedRank: s.sharedRank,
    points: s.points,
    hits: s.hits,
    picks: s.totalPicks,
    last: lastRound.get(s.selectorId) ?? null,
  }));

  const kinds = new Map<string, number>();
  const byPos = new Map<string, number>();
  for (const m of window) {
    for (const e of m.events) {
      kinds.set(e.kind, (kinds.get(e.kind) ?? 0) + 1);
      if (e.kind === "own_goal") continue;
      const pos = getPlayer(e.scorerId)?.position ?? "Other";
      byPos.set(pos, (byPos.get(pos) ?? 0) + 1);
    }
  }
  const goalTypes = KIND_ORDER.filter((k) => kinds.get(k)).map((k) => ({ key: k, count: kinds.get(k)! })).sort((a, b) => b.count - a.count);
  const goalsByPosition = [...byPos.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);

  return {
    range,
    window,
    seasonPlayed: played.length,
    goals: { value: sum(goalSeries), prev: hasPrev ? sum(before.map(goalsIn)) : null },
    goalsPerNight: { value: r1(avg(goalSeries)), prev: hasPrev ? r1(avg(before.map(goalsIn))) : null },
    turnout: { value: r1(avg(sheets)), prev: hasPrev && prevSheets.length ? r1(avg(prevSheets)) : null },
    goalSeries,
    results,
    players,
    managers,
    goalTypes,
    goalsByPosition,
  };
}
