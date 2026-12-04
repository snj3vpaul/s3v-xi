import { describe, expect, it } from "vitest";
import { simulateSeason } from "./simulate";
import { deriveSeason } from "./derive";
import { buildDashboard } from "./dashboard";

/**
 * Known totals: every expected figure is worked out here from the raw match
 * days, not through the dashboard's own helpers, so a wrong window or a
 * rounding slip shows up as a mismatch.
 */
function fixture(weeks: number) {
  const state = simulateSeason("dash01", weeks).state;
  const { rules, played, standings } = deriveSeason(state);
  return { state, rules, played, standings };
}

describe("league dashboard", () => {
  it("DB01 season totals equal the raw scoresheets and the season table", () => {
    const { state, rules, played, standings } = fixture(9);
    const d = buildDashboard(state, rules, "season");
    const goals = played.reduce((t, m) => t + m.events.length, 0);
    expect(d.window).toHaveLength(played.length);
    expect(d.goals).toEqual({ value: goals, prev: null });
    expect(d.goalSeries.reduce((t, x) => t + x, 0)).toBe(goals);
    expect(d.goalTypes.reduce((t, x) => t + x.count, 0)).toBe(goals);
    const ownGoals = played.flatMap((m) => m.events).filter((e) => e.kind === "own_goal").length;
    expect(d.goalsByPosition.reduce((t, x) => t + x.count, 0)).toBe(goals - ownGoals);
    // The leaderboard is the season table: same leader, same points.
    const leader = standings.find((r) => r.rank === 1)!;
    expect(d.players[0].points).toBe(leader.points);
    for (const p of d.players) expect(p.series.reduce((t, x) => t + x, 0)).toBe(p.points);
    const res = d.results.A + d.results.B + d.results.draws;
    expect(res).toBe(played.filter((m) => !m.noResult).length);
  });

  it("DB02 last 4 compares with the 4 before, and only those", () => {
    const { state, rules, played } = fixture(9);
    const d = buildDashboard(state, rules, 4);
    const win = played.slice(-4);
    const prev = played.slice(-8, -4);
    expect(d.window.map((m) => m.id)).toEqual(win.map((m) => m.id));
    const g = (ms: typeof played) => ms.reduce((t, m) => t + m.events.length, 0);
    expect(d.goals).toEqual({ value: g(win), prev: g(prev) });
    expect(d.goalsPerNight.value).toBe(Math.round((g(win) / 4) * 10) / 10);
    expect(d.goalsPerNight.prev).toBe(Math.round((g(prev) / 4) * 10) / 10);
  });

  it("DB03 no comparison when there aren't enough Thursdays before the window", () => {
    const { state, rules } = fixture(6);
    const d = buildDashboard(state, rules, 4);
    expect(d.window).toHaveLength(4);
    expect(d.goals.prev).toBeNull();
    expect(d.goalsPerNight.prev).toBeNull();
  });

  it("DB04 'last' is null for anyone who sat the latest Thursday out", () => {
    const { state, rules, played } = fixture(5);
    const d = buildDashboard(state, rules, "season");
    const latest = played.at(-1)!;
    const onSheet = new Set([...(latest.draw?.teamA ?? []), ...(latest.draw?.teamB ?? [])]);
    for (const p of d.players) if (!onSheet.has(p.id)) expect(p.last).toBeNull();
  });

  it("DB05 an empty season gives zeros, not errors", () => {
    const { state, rules } = fixture(0);
    const d = buildDashboard({ ...state, matchDays: state.matchDays.filter((m) => m.status !== "played") }, rules, "season");
    expect(d.window).toHaveLength(0);
    expect(d.goals.value).toBe(0);
    expect(d.players).toHaveLength(0);
  });
});
