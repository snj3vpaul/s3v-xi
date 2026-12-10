/** Match Centre: admin detailed stats (ledger), previews, fantasy lens and season cards. */
import { describe, expect, it } from "vitest";
import { createMatchDay, initialState, saveScorecard, setMatchDetail, setTeamSheet, type Ctx } from "@/lib/league/ledger";
import { scoreMatch } from "@/lib/scoring/rules";
import type { GoalEvent, LeagueState, MatchDay } from "@/lib/league/types";
import { generateMatchCentre } from "./generate";
import { fantasyLens, formStrip, headToHeadRecord, matchPreview, seasonCards, seasonSeries } from "./league";
import { DEC3 } from "./fixtures/dec3";

let n = 0;
const at = (iso: string): Ctx => ({ now: new Date(iso), newId: () => `mc-${++n}` });
const WHITE = ["vikram", "robin", "archit", "tadas"];
const RED = ["nakul", "harpreet", "vineet", "sanjeev"];

/** A week with teams and a published scorecard. */
function week(s: LeagueState, date: string, goals: Omit<GoalEvent, "id">[], motm = { A: "vikram", B: "nakul" }) {
  const c = createMatchDay(s, { date }, at(`${date}T00:00:00Z`));
  s = setTeamSheet(c.state, c.match.id, { teamA: WHITE, teamB: RED }, at(`${date}T20:00:00Z`));
  const events = goals.map((g, i) => ({ ...g, id: `${date}-g${i}` }));
  s = saveScorecard(s, c.match.id, events, { motm, rotationChecked: true }, at(`${date}T23:59:00Z`));
  return { s, id: c.match.id };
}

describe("detailed stats (admin)", () => {
  it("DT01 needs a scorecard; real values are stored field by field and audited; empty clears", () => {
    const c = createMatchDay(initialState(), { date: "2026-12-03" }, at("2026-12-01T00:00:00Z"));
    let s = setTeamSheet(c.state, c.match.id, { teamA: WHITE, teamB: RED }, at("2026-12-03T20:00:00Z"));
    expect(() => setMatchDetail(s, c.match.id, { sides: { A: { shots: 30 } } }, at("2026-12-04T05:00:00Z"))).toThrow(/scorecard/);
    s = saveScorecard(s, c.match.id, [{ id: "g1", side: "A", kind: "open_play", scorerId: "vikram", assistId: "robin" }], { motm: { A: "vikram", B: "nakul" }, rotationChecked: true }, at("2026-12-04T04:00:00Z"));
    const card = s.matchDays[0];
    s = setMatchDetail(s, c.match.id, { sides: { A: { shots: 30, onTarget: 12 }, B: { possession: 45 } }, players: { vikram: { shots: 9 } }, goalMinutes: { g1: 17 } }, at("2026-12-04T05:00:00Z"));
    const m = s.matchDays[0];
    expect(m.detail).toEqual({
      sides: { A: { shots: 30, onTarget: 12 }, B: { possession: 45 } },
      players: { vikram: { shots: 9 } },
      goalMinutes: { g1: 17 },
      updatedAt: "2026-12-04T05:00:00.000Z",
    });
    // Real data untouched, points untouched.
    expect(m.events).toEqual(card.events);
    expect(m.motm).toEqual(card.motm);
    expect([...scoreMatch(m).values()]).toEqual([...scoreMatch(card).values()]);
    expect(s.audit.at(-1)).toMatchObject({ action: "detail.set", before: null });
    const d = generateMatchCentre(m);
    expect(d.sides.A).toMatchObject({ shots: 30, onTarget: 12, possession: 55 });
    expect(d.goals[0]).toMatchObject({ minute: 17, minuteSource: "detail" });
    s = setMatchDetail(s, c.match.id, {}, at("2026-12-04T06:00:00Z"));
    expect(s.matchDays[0].detail).toBeUndefined();
  });

  it("DT02 rejects numbers that contradict the scorecard", () => {
    let { s, id } = week(initialState(), "2026-12-03", [
      { side: "A", kind: "open_play", scorerId: "vikram" },
      { side: "A", kind: "open_play", scorerId: "vikram" },
      { side: "B", kind: "own_goal", scorerId: "robin" },
    ]);
    const bad = (input: Parameters<typeof setMatchDetail>[2], re: RegExp) => expect(() => setMatchDetail(s, id, input, at("2026-12-05T00:00:00Z"))).toThrow(re);
    bad({ sides: { A: { onTarget: 1 } } }, /fewer than their 2 goals/);
    bad({ sides: { A: { shots: 5, onTarget: 6 } } }, /fewer than shots on target/);
    bad({ sides: { A: { onTarget: 4 }, B: { saves: 3 } } }, /at least their 2 goals plus the 3 saves/);
    bad({ sides: { A: { possession: 60 }, B: { possession: 50 } } }, /add up to 100/);
    bad({ players: { vikram: { shots: 1 } } }, /at least 2 shots/);
    bad({ players: { danish: { shots: 1 } } }, /isn't on this team sheet/);
    bad({ sides: { A: { shots: 5 } }, players: { vikram: { shots: 4 }, robin: { shots: 3 } } }, /more than the side's 5/);
    bad({ sides: { A: { shots: -1 } } }, /whole number/);
    bad({ shotLogComplete: true }, /no live shot log/);
    // Red's own-goal "goal" isn't a shot: Red on target 0 is fine.
    s = setMatchDetail(s, id, { sides: { B: { onTarget: 0, shots: 0 } } }, at("2026-12-05T00:00:00Z"));
    expect(s.matchDays[0].detail?.sides?.B).toEqual({ onTarget: 0, shots: 0 });
  });
});

describe("league views", () => {
  function season() {
    let s = initialState();
    let r = week(s, "2026-11-19", [{ side: "A", kind: "open_play", scorerId: "vikram" }, { side: "B", kind: "open_play", scorerId: "nakul" }]);
    const w1 = r.id;
    r = week(r.s, "2026-11-26", [
      { side: "A", kind: "open_play", scorerId: "vikram", assistId: "robin" },
      { side: "A", kind: "open_play", scorerId: "vikram" },
      { side: "A", kind: "open_play", scorerId: "vikram" },
    ]);
    const w2 = r.id;
    r = week(r.s, "2026-12-03", [{ side: "B", kind: "open_play", scorerId: "nakul" }]);
    s = r.s;
    return { s, w1, w2, w3: r.id };
  }

  it("LV01 form strips, head to head and season cards come from real results", () => {
    const { s, w3 } = season();
    expect(formStrip(s.matchDays, "vikram").map((f) => f.result)).toEqual(["D", "W", "L"]);
    expect(formStrip(s.matchDays, "nakul").map((f) => f.result)).toEqual(["D", "L", "W"]);
    const m3 = s.matchDays.find((m) => m.id === w3)!;
    // Before week 3 kicks off, it isn't counted.
    expect(formStrip(s.matchDays, "vikram", m3.kickoffAt, false)).toHaveLength(2);
    expect(headToHeadRecord(s.matchDays)).toMatchObject({ played: 3, whiteWins: 1, redWins: 1, draws: 1, whiteGoals: 4, redGoals: 2 });
    const cards = seasonCards(s.matchDays);
    expect(cards.goldenBoot[0]).toEqual({ playerId: "vikram", goals: 4, assists: 0 });
    expect(cards.hatTricks).toEqual([expect.objectContaining({ playerId: "vikram", goals: 3 })]);
    expect(cards.streaks.find((x) => x.playerId === "vikram")).toEqual({ playerId: "vikram", current: 0, best: 2 });
    expect(cards.streaks.find((x) => x.playerId === "nakul")).toEqual({ playerId: "nakul", current: 1, best: 1 });
    expect(cards.ironKeeper.length).toBeGreaterThan(0);
  });

  it("LV02 preview: line-up form, head to head, live Pick 7 ownership", () => {
    const { s } = season();
    const c = createMatchDay(s, { date: "2026-12-10" }, at("2026-12-08T00:00:00Z"));
    const s2 = setTeamSheet(c.state, c.match.id, { teamA: WHITE, teamB: RED }, at("2026-12-10T20:00:00Z"));
    const next = s2.matchDays.find((m) => m.id === c.match.id)!;
    const p = matchPreview(s2.matchDays, next, { teams: 4, selected: { vikram: 3 }, captained: { vikram: 2 } });
    expect(p.teams).toEqual({ A: WHITE, B: RED });
    expect(p.h2h.played).toBe(3);
    const vik = p.players.find((x) => x.playerId === "vikram")!;
    expect(vik).toMatchObject({ side: "A", form: ["D", "W", "L"], apps: 3, goals: 4, selectedBy: 0.75, captainedBy: 0.5 });
    expect(p.sideForm.A).toBeGreaterThan(0);
  });

  it("LV03 fantasy lens: breakdown adds up; most picked, captained and the differential", () => {
    const { s, w2 } = season();
    const m = s.matchDays.find((x) => x.id === w2)!;
    const sels: MatchDay["selections"] = [
      { selectorId: "u1", picks: ["vikram", "nakul", "archit", "tadas", "vineet", "sanjeev", "harpreet"], captain: "vikram", submittedAt: "" },
      { selectorId: "u2", picks: ["vikram", "nakul", "archit", "tadas", "vineet", "sanjeev", "harpreet"], captain: "vikram", submittedAt: "" },
      { selectorId: "u3", picks: ["vikram", "nakul", "archit", "tadas", "vineet", "sanjeev", "robin"], captain: "nakul", submittedAt: "" },
      { selectorId: "u4", picks: ["vikram", "nakul", "archit", "tadas", "vineet", "sanjeev", "harpreet"], captain: "vikram", submittedAt: "" },
    ];
    const lens = fantasyLens(m, undefined, sels);
    const lines = scoreMatch(m);
    for (const l of lens.lines) {
      expect(l.total).toBe(lines.get(l.playerId)!.points);
      expect(l.parts.reduce((a, p) => a + p.points, 0)).toBe(l.total);
    }
    expect(lens.mostPicked[0]).toMatchObject({ count: 4, share: 1 });
    expect(lens.mostCaptained[0]).toEqual({ playerId: "vikram", count: 3, share: 0.75 });
    // Robin: assist + win, picked by 1 of 4 (25%).
    expect(lens.differential).toMatchObject({ playerId: "robin", share: 0.25 });
    expect(fantasyLens(m, undefined, []).differential).toBeNull();
  });

  it("LV04 season series: cumulative lines, attendance and totals", () => {
    const { s } = season();
    const ss = seasonSeries(s.matchDays);
    expect(ss.weeks.map((w) => w.attendance)).toEqual([8, 8, 8]);
    expect(ss.cumulative.find((c) => c.playerId === "vikram")).toEqual({ playerId: "vikram", goals: [1, 4, 4], assists: [0, 0, 0] });
    const vik = ss.totals.find((t) => t.playerId === "vikram")!;
    expect(vik).toMatchObject({ apps: 3, goals: 4 });
    expect(vik.avgRating).toBeGreaterThan(1);
  });

  it("LV05 Dec 3 lens: Savi and Sahir are the two MOTMs", () => {
    const lens = fantasyLens({ ...DEC3, selections: [] } as unknown as MatchDay);
    const motm = lens.lines.filter((l) => l.parts.some((p) => p.kind === "motm")).map((l) => l.playerId).sort();
    expect(motm).toEqual(["sahir", "savi"]);
  });
});
