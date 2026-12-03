/** Live shots, attempts on goal and saves: ledger + stats. No points effect. */
import { describe, expect, it } from "vitest";
import { addShot, createMatchDay, initialState, liveGoalsAsEvents, removeShot, saveScorecard, setTeamSheet, type Ctx } from "./ledger";
import { matchShots, seasonShots } from "./shotStats";
import { scoreMatch } from "@/lib/scoring/rules";
import type { LeagueState } from "./types";

let n = 0;
const at = (iso: string): Ctx => ({ now: new Date(iso), newId: () => `sh-${++n}` });
const WHITE = ["vikram", "robin", "archit", "tadas"];
const RED = ["nakul", "harpreet", "vineet", "sanjeev"];

function setup() {
  let s: LeagueState = initialState();
  const c = createMatchDay(s, { date: "2026-12-03" }, at("2026-12-01T00:00:00Z"));
  s = c.state;
  return { s, id: c.match.id };
}

describe("shots", () => {
  it("SH01 needs the team sheet; names are optional but must be playing", () => {
    let { s, id } = setup();
    expect(() => addShot(s, { matchId: id, side: "A", outcome: "off" }, at("2026-12-04T03:10:00Z"))).toThrow(/team sheet/);
    s = setTeamSheet(s, id, { teamA: WHITE, teamB: RED }, at("2026-12-03T20:00:00Z"));
    s = addShot(s, { matchId: id, side: "A", outcome: "off" }, at("2026-12-04T03:10:00Z"));
    expect(s.matchDays[0].shots).toHaveLength(1);
    expect(s.matchDays[0].shots![0]).toMatchObject({ side: "A", outcome: "off", shooterId: null, keeperId: null });
    expect(() => addShot(s, { matchId: id, side: "A", outcome: "on", shooterId: "danish" }, at("2026-12-04T03:11:00Z"))).toThrow(/team sheet/);
    expect(() => addShot(s, { matchId: id, side: "A", outcome: "nope" as never }, at("2026-12-04T03:11:00Z"))).toThrow(/Unknown/);
    // A keeper is only kept on a save.
    s = addShot(s, { matchId: id, side: "A", outcome: "on", shooterId: "vikram", keeperId: "vineet" }, at("2026-12-04T03:12:00Z"));
    expect(s.matchDays[0].shots![1].keeperId).toBeNull();
    // Taps aren't audited one by one.
    expect(s.audit.at(-1)?.action).toBe("teams.set");
  });

  it("SH02 undo removes one shot and is audited", () => {
    let { s, id } = setup();
    s = setTeamSheet(s, id, { teamA: WHITE, teamB: RED }, at("2026-12-03T20:00:00Z"));
    s = addShot(s, { matchId: id, side: "B", outcome: "saved", shooterId: "nakul", keeperId: "archit" }, at("2026-12-04T03:10:00Z"));
    const shotId = s.matchDays[0].shots![0].id;
    s = removeShot(s, id, shotId, at("2026-12-04T03:11:00Z"));
    expect(s.matchDays[0].shots).toEqual([]);
    expect(s.audit.at(-1)).toMatchObject({ action: "shots.remove", before: { id: shotId } });
    expect(() => removeShot(s, id, shotId, at("2026-12-04T03:12:00Z"))).toThrow(/already removed/);
  });

  it("SH03 stats: goals are shots on target, own goals aren't shots, saves credit the keeper; points unchanged", () => {
    let { s, id } = setup();
    s = setTeamSheet(s, id, { teamA: WHITE, teamB: RED }, at("2026-12-03T20:00:00Z"));
    const before = s;
    const shots: [("A" | "B"), ("off" | "on" | "saved"), string | null, string | null][] = [
      ["A", "off", "vikram", null],
      ["A", "saved", "vikram", "vineet"],
      ["A", "on", null, null],
      ["B", "saved", "nakul", "archit"],
      ["B", "off", null, null],
    ];
    for (const [side, outcome, shooterId, keeperId] of shots) s = addShot(s, { matchId: id, side, outcome, shooterId, keeperId }, at("2026-12-04T03:20:00Z"));
    const goals = [
      { id: "g1", side: "A" as const, kind: "open_play" as const, scorerId: "vikram", assistId: "robin" },
      { id: "g2", side: "A" as const, kind: "own_goal" as const, scorerId: "vineet" },
    ];
    const card = { motm: { A: "vikram", B: "nakul" }, rotationChecked: true };
    s = saveScorecard(s, id, goals, card, at("2026-12-04T04:05:00Z"));
    const m = s.matchDays[0];
    expect(matchShots(m)).toEqual({
      A: { shots: 4, onTarget: 3, goals: 1, saved: 1 },
      B: { shots: 2, onTarget: 1, goals: 0, saved: 1 },
    });
    const vik = seasonShots([m]).find((p) => p.playerId === "vikram");
    expect(vik).toEqual({ playerId: "vikram", shots: 3, onTarget: 2, goals: 1, saves: 0 });
    expect(seasonShots([m]).find((p) => p.playerId === "vineet")?.saves).toBe(1);
    expect(seasonShots([m]).find((p) => p.playerId === "archit")?.saves).toBe(1);
    // Same scorecard without a shot log scores exactly the same.
    const plain = saveScorecard(before, id, goals, card, at("2026-12-04T04:05:00Z")).matchDays[0];
    expect([...scoreMatch(m).values()]).toEqual([...scoreMatch(plain).values()]);
  });
});

describe("match clock", () => {
  it("CL01 starts by itself at kick-off; minute stamps on shots; restart moves the clock, not the Pick 7 deadline", async () => {
    const { matchMinute, fmtMinute } = await import("./matchClock");
    const { setClockStart } = await import("./ledger");
    let { s, id } = setup();
    s = setTeamSheet(s, id, { teamA: WHITE, teamB: RED }, at("2026-12-03T20:00:00Z"));
    const m0 = s.matchDays[0];
    // 2026-12-03 22:00 Toronto = 2026-12-04T03:00Z
    expect(m0.kickoffAt).toBe("2026-12-04T03:00:00.000Z");
    expect(matchMinute(m0, new Date("2026-12-04T02:59:59Z"))).toBeNull();
    expect(matchMinute(m0, new Date("2026-12-04T03:00:00Z"))).toBe(1);
    expect(matchMinute(m0, new Date("2026-12-04T03:22:30Z"))).toBe(23);
    expect(fmtMinute(63)).toBe("60+3′");
    expect(matchMinute(m0, new Date("2026-12-04T05:01:00Z"))).toBeNull();
    s = addShot(s, { matchId: id, side: "A", outcome: "off" }, at("2026-12-04T03:22:30Z"));
    s = addShot(s, { matchId: id, side: "A", outcome: "off" }, at("2026-12-04T02:50:00Z"));
    expect(s.matchDays[0].shots!.map((x) => x.minute)).toEqual([23, null]);
    // Kicked off 7 minutes late.
    expect(() => setClockStart(s, id, "2026-12-04T03:30:00Z", at("2026-12-04T03:07:00Z"))).toThrow(/future/);
    s = setClockStart(s, id, "2026-12-04T03:07:00Z", at("2026-12-04T03:07:00Z"));
    expect(s.matchDays[0]).toMatchObject({ clockStartedAt: "2026-12-04T03:07:00.000Z", kickoffAt: "2026-12-04T03:00:00.000Z" });
    expect(s.audit.at(-1)).toMatchObject({ action: "clock.set", after: "2026-12-04T03:07:00.000Z" });
    s = addShot(s, { matchId: id, side: "B", outcome: "saved" }, at("2026-12-04T03:17:10Z"));
    expect(s.matchDays[0].shots!.at(-1)!.minute).toBe(11);
    s = setClockStart(s, id, null, at("2026-12-04T03:18:00Z"));
    expect(s.matchDays[0].clockStartedAt).toBeNull();
  });
});

describe("live goals", () => {
  it("LG01 a Goal tap stamps the minute, pre-fills the scorecard, and isn't counted twice once it's published", () => {
    let { s, id } = setup();
    s = setTeamSheet(s, id, { teamA: WHITE, teamB: RED }, at("2026-12-03T20:00:00Z"));
    // 10 pm Toronto = 03:00Z. Goal in the 31st minute, then one in the 12th with no names.
    s = addShot(s, { matchId: id, side: "A", outcome: "goal", shooterId: "vikram", assistId: "robin" }, at("2026-12-04T03:30:10Z"));
    s = addShot(s, { matchId: id, side: "B", outcome: "goal" }, at("2026-12-04T03:11:00Z"));
    expect(() => addShot(s, { matchId: id, side: "A", outcome: "goal", shooterId: "robin", assistId: "robin" }, at("2026-12-04T03:40:00Z"))).toThrow(/own goal/);
    // An assist on a non-goal is dropped.
    s = addShot(s, { matchId: id, side: "A", outcome: "off", shooterId: "archit", assistId: "robin" }, at("2026-12-04T03:41:00Z"));
    expect(s.matchDays[0].shots!.at(-1)!.assistId).toBeUndefined();
    const pre = liveGoalsAsEvents(s.matchDays[0]);
    expect(pre.map((e) => [e.side, e.scorerId, e.assistId, e.minute])).toEqual([["B", "", null, 12], ["A", "vikram", "robin", 31]]);
    // Before full time the live goals count in the tally.
    expect(matchShots(s.matchDays[0])).toMatchObject({ A: { goals: 1, shots: 2, onTarget: 1 }, B: { goals: 1, shots: 1, onTarget: 1 } });
    // At full time the admin fills in the scorer nobody caught and publishes.
    const events = pre.map((e) => (e.scorerId ? e : { ...e, scorerId: "nakul" }));
    s = saveScorecard(s, id, events, { motm: { A: "vikram", B: "nakul" }, rotationChecked: true }, at("2026-12-04T04:05:00Z"));
    const m = s.matchDays[0];
    expect(m.events.map((e) => e.minute)).toEqual([12, 31]);
    expect(matchShots(m)).toMatchObject({ A: { goals: 1, shots: 2 }, B: { goals: 1, shots: 1 } });
    expect(seasonShots([m]).find((p) => p.playerId === "vikram")).toMatchObject({ shots: 1, goals: 1 });
    // Goals are now changed on the scorecard only.
    expect(() => addShot(s, { matchId: id, side: "A", outcome: "goal" }, at("2026-12-04T04:10:00Z"))).toThrow(/scorecard/);
    const goalShot = m.shots!.find((x) => x.outcome === "goal")!;
    expect(() => removeShot(s, id, goalShot.id, at("2026-12-04T04:10:00Z"))).toThrow(/scorecard/);
  });
});
