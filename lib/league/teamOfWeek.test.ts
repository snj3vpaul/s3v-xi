import { describe, expect, it } from "vitest";
import { FORMATION_RANGE, POSITIONS, getPlayer } from "@/config/club";
import { emptyLine, playedMatches, scoreMatch, type PlayerMatchLine } from "@/lib/scoring/rules";
import { rulesFrom } from "./ledger";
import { simulateSeason } from "./simulate";
import { pickSeven, teamsOfTheWeek } from "./teamOfWeek";

const line = (id: string, points: number, goals = 0, assists = 0): PlayerMatchLine => ({ ...emptyLine(id), points, goals, assists });

describe("team of the week", () => {
  it("T01 picks the top seven by points when the shape allows it", () => {
    // DEF archit/vineet, CM tadas/sanjeev, CAM robin, ATT inder/nakul, plus low scorers.
    const lines = [
      line("inder", 15, 2), line("tadas", 12), line("archit", 11), line("robin", 10), line("nakul", 9),
      line("sanjeev", 8), line("vineet", 7), line("danial", 2), line("jedi", 1), line("vikram", 0),
    ];
    const seven = pickSeven(lines);
    expect(seven.map((x) => x.id)).toEqual(["inder", "tadas", "archit", "robin", "nakul", "sanjeev", "vineet"]);
  });

  it("T02 respects the position limits: a fourth attacker gives way to the best defender", () => {
    const lines = [
      line("inder", 20), line("nakul", 19), line("harpreet", 18), line("vikram", 17), // 4 ATT (max 3)
      line("tadas", 5), line("sanjeev", 4), line("robin", 3), line("archit", 1), line("vineet", 0),
    ];
    const seven = pickSeven(lines);
    const ids = seven.map((x) => x.id);
    expect(ids).not.toContain("vikram");
    expect(ids).toContain("archit"); // DEF minimum 1, even on 1 point
    for (const pos of POSITIONS) {
      const n = seven.filter((x) => x.position === pos).length;
      expect(n).toBeLessThanOrEqual(FORMATION_RANGE[pos].max);
      expect(n).toBeGreaterThanOrEqual(FORMATION_RANGE[pos].min);
    }
  });

  it("T03 breaks ties on goals, then assists, then name", () => {
    const seven = pickSeven([line("tadas", 6, 0, 2), line("sanjeev", 6, 1, 0), line("jedi", 6, 0, 2)]);
    expect(seven.map((x) => x.id)).toEqual(["sanjeev", "jedi", "tadas"]);
  });

  it("T04 one legal seven per played gameweek, newest first, scored from the scoresheet", () => {
    const { state } = simulateSeason("totw", 5);
    const rules = rulesFrom(state.settings);
    const teams = teamsOfTheWeek(state.matchDays, rules);
    expect(teams.length).toBe(playedMatches(state.matchDays).length);
    expect(teams.map((t) => t.gw)).toEqual([...teams.map((t) => t.gw)].sort((a, b) => b - a));
    for (const t of teams) {
      expect(t.seven).toHaveLength(7);
      const m = state.matchDays.find((x) => x.id === t.matchId)!;
      const lines = scoreMatch(m, rules);
      for (const x of t.seven) {
        expect(m.attendees).toContain(x.id);
        expect(x.points).toBe(lines.get(x.id)!.points);
        expect(getPlayer(x.id)?.position).toBe(x.position);
      }
      // Nobody left out outscored the weakest pick at the same position.
      const weakest = Math.min(...t.seven.map((x) => x.points));
      const out = [...lines.values()].filter((l) => !t.seven.some((x) => x.id === l.playerId) && getPlayer(l.playerId)?.position);
      for (const l of out) {
        const pos = getPlayer(l.playerId)!.position!;
        const full = t.byPosition[pos].length >= FORMATION_RANGE[pos].max;
        if (!full) expect(l.points).toBeLessThanOrEqual(weakest);
      }
      expect(t.total).toBe(t.seven.reduce((s, x) => s + x.points, 0));
      expect(t.star?.id).toBe(t.seven[0].id);
    }
  });
});
