/** Match Centre generator: deterministic, pure, and consistent with the real scorecard. */
import { describe, expect, it } from "vitest";
import { PICKABLE } from "@/config/club";
import { mulberry32 } from "@/lib/random";
import { scoreline } from "@/lib/scoring/rules";
import type { DrawResult, GoalEvent, GoalKind, ShotEvent, Side } from "@/lib/league/types";
import { DEC3 } from "./fixtures/dec3";
import { generateMatchCentre, goalMinutes, SIM_SHOTS, type GenMatch } from "./generate";
import type { MatchCentreData } from "./types";

const ON_TARGET = new Set(["goal", "saved", "woodwork"]);

/** A random but well-formed played match. */
function randomMatch(seed: number, opts: { withLog?: boolean } = {}): GenMatch {
  const r = mulberry32(seed);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
  const ids = [...PICKABLE.map((p) => p.id)].sort(() => r() - 0.5);
  const per = 5 + Math.floor(r() * 4);
  const A = ids.slice(0, per);
  const B = ids.slice(per, per * 2);
  const ga = Math.floor(r() * 12);
  const gb = Math.floor(r() * 12);
  const events: GoalEvent[] = [];
  const kinds: GoalKind[] = ["open_play", "open_play", "open_play", "penalty", "free_kick", "own_goal"];
  for (let i = 0; i < ga + gb; i++) {
    const side: Side = i < ga ? "A" : "B";
    const kind = pick(kinds);
    const mine = side === "A" ? A : B;
    const theirs = side === "A" ? B : A;
    const scorerId = kind === "own_goal" ? pick(theirs) : pick(mine);
    const assistId = kind === "open_play" && r() < 0.7 ? pick(mine.filter((x) => x !== scorerId)) : null;
    events.push({ id: `e${seed}-${i}`, side, kind, scorerId, assistId, minute: r() < 0.6 ? 1 + Math.floor(r() * 60) : null });
  }
  events.sort(() => r() - 0.5);
  const shots: ShotEvent[] = opts.withLog
    ? Array.from({ length: Math.floor(r() * 8) }, (_, i) => {
        const side: Side = r() < 0.5 ? "A" : "B";
        const outcome = pick(["off", "on", "saved"] as const);
        return { id: `l${i}`, side, outcome, shooterId: pick(side === "A" ? A : B), keeperId: outcome === "saved" ? pick(side === "A" ? B : A) : null, minute: 1 + Math.floor(r() * 60), at: "" };
      })
    : [];
  return {
    id: `match-${seed}`,
    date: "2026-12-03",
    attendees: [...A, ...B],
    draw: { algorithm: "manual", teamA: A, teamB: B, floater: null, floaterFirstHalf: null } as unknown as DrawResult,
    events,
    motm: { A: pick(A), B: pick(B) },
    rotationMissed: r() < 0.3 ? [{ playerId: A[0], reason: "gk" }] : [],
    shots,
  };
}

function checkConsistency(m: GenMatch, d: MatchCentreData) {
  const score = scoreline(m.events);
  expect(d.score).toEqual(score);
  // Every real goal is a goal (or own goal) in the shot map and in the timeline, once.
  for (const e of m.events) {
    const inMap = d.shots.filter((x) => x.eventId === e.id);
    expect(inMap).toHaveLength(1);
    expect(inMap[0].side).toBe(e.side);
    expect(inMap[0].shooterId).toBe(e.scorerId);
    expect(["goal", "own_goal"]).toContain(inMap[0].result);
    const g = d.goals.find((x) => x.eventId === e.id)!;
    expect(g.scorerId).toBe(e.scorerId);
    expect(g.assistId).toBe(e.assistId ?? null);
    if (e.minute != null) expect(g.minute).toBe(e.minute);
    expect(inMap[0].minute).toBe(g.minute);
  }
  expect(d.shots.filter((x) => x.result === "goal" || x.result === "own_goal")).toHaveLength(m.events.length);
  for (const s of ["A", "B"] as Side[]) {
    const mine = d.shots.filter((x) => x.side === s && x.result !== "own_goal");
    const goalsScored = mine.filter((x) => x.result === "goal").length;
    expect(d.sides[s].shots).toBe(mine.length);
    expect(d.sides[s].onTarget).toBe(mine.filter((x) => ON_TARGET.has(x.result)).length);
    expect(d.sides[s].onTarget).toBeGreaterThanOrEqual(goalsScored);
    expect(d.sides[s].shots).toBeGreaterThanOrEqual(d.sides[s].onTarget);
    expect(d.sides[s].saves).toBe(d.shots.filter((x) => x.side !== s && x.result === "saved").length);
    expect(d.sides[s].goals).toBe(score[s]);
    // Players' shots add up to the side's (every simulated shot has a shooter).
    expect(d.players.filter((p) => p.side === s).reduce((a, p) => a + p.shots, 0)).toBe(mine.filter((x) => x.shooterId).length);
    // MOTM tops their side.
    const side = d.players.filter((p) => p.side === s);
    const motm = side.find((p) => p.motm);
    if (motm) for (const p of side) if (p !== motm) expect(motm.rating).toBeGreaterThan(p.rating);
    for (const p of side) {
      expect(p.rating).toBeGreaterThanOrEqual(1);
      expect(p.rating).toBeLessThanOrEqual(10);
    }
  }
  expect(d.sides.A.possession + d.sides.B.possession).toBe(100);
  for (const x of d.shots) {
    expect(x.x).toBeGreaterThanOrEqual(0);
    expect(x.x).toBeLessThanOrEqual(40);
    expect(x.y).toBeGreaterThanOrEqual(0);
    expect(x.y).toBeLessThanOrEqual(20);
    expect(x.xg).toBeGreaterThanOrEqual(0);
    expect(x.xg).toBeLessThan(1);
  }
  expect(d.momentum).toHaveLength(d.endMinute);
}

describe("Match Centre generator", () => {
  it("MC01 is deterministic: same match, same numbers; another match, other numbers", () => {
    const m = randomMatch(7);
    expect(generateMatchCentre(m)).toEqual(generateMatchCentre(structuredClone(m)));
    expect(generateMatchCentre({ ...m, id: "other" }).shots).not.toEqual(generateMatchCentre(m).shots);
  });

  it("MC02 is pure: the match it reads is left untouched", () => {
    const m = randomMatch(11, { withLog: true });
    const copy = structuredClone(m);
    generateMatchCentre(m);
    expect(m).toEqual(copy);
  });

  it("MC03 stays consistent with the real scorecard across 500 random matches", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const m = randomMatch(seed, { withLog: seed % 3 === 0 });
      const d = generateMatchCentre(m);
      checkConsistency(m, d);
      if (!m.shots?.length)
        for (const s of ["A", "B"] as Side[]) {
          expect(d.sides[s].shots).toBeGreaterThanOrEqual(SIM_SHOTS.min);
          expect(d.sides[s].shots).toBeLessThanOrEqual(SIM_SHOTS.max);
        }
    }
  });

  it("MC04 winners usually, but not always, lead on xG", () => {
    let decided = 0;
    let led = 0;
    for (let seed = 1000; seed < 1500; seed++) {
      const d = generateMatchCentre(randomMatch(seed));
      if (!d.winner) continue;
      decided++;
      const loser = d.winner === "A" ? "B" : "A";
      if (d.sides[d.winner].xg > d.sides[loser].xg) led++;
    }
    const rate = led / decided;
    expect(rate).toBeGreaterThan(0.65);
    expect(rate).toBeLessThan(0.92);
  });

  it("MC05 keeps live shot-log entries and credits logged saves to the logged keeper", () => {
    const m = randomMatch(21, { withLog: true });
    m.shots = [
      { id: "x1", side: "A", outcome: "off", shooterId: m.draw!.teamA[0], keeperId: null, minute: 12, at: "" },
      { id: "x2", side: "B", outcome: "saved", shooterId: m.draw!.teamB[1], keeperId: m.draw!.teamA[2], minute: 40, at: "" },
    ];
    const d = generateMatchCentre(m);
    expect(d.shots.find((x) => x.id === "l-x1")).toMatchObject({ source: "log", minute: 12, result: "off", shooterId: m.draw!.teamA[0] });
    expect(d.shots.find((x) => x.id === "l-x2")).toMatchObject({ source: "log", minute: 40, result: "saved", keeperId: m.draw!.teamA[2] });
  });

  it("MC06 a player who skipped their GK turn never gets a keeper stint", () => {
    for (let seed = 1; seed < 80; seed++) {
      const m = randomMatch(seed);
      const skipped = (m.rotationMissed ?? []).map((x) => x.playerId);
      const d = generateMatchCentre(m);
      for (const k of d.keepers) expect(skipped).not.toContain(k.playerId);
      // Stints cover the whole match for each side.
      for (const s of ["A", "B"] as Side[]) {
        const st = d.keepers.filter((k) => k.side === s);
        expect(st[0].from).toBe(0);
        for (let i = 1; i < st.length; i++) expect(st[i].from).toBe(st[i - 1].to);
      }
    }
  });

  it("MC07 missing goal minutes are drawn in scorecard order between recorded ones", () => {
    const m = randomMatch(3);
    m.events = [
      { id: "a", side: "A", kind: "open_play", scorerId: m.draw!.teamA[0], minute: 10 },
      { id: "b", side: "A", kind: "open_play", scorerId: m.draw!.teamA[0], minute: null },
      { id: "c", side: "B", kind: "open_play", scorerId: m.draw!.teamB[0], minute: null },
      { id: "d", side: "B", kind: "open_play", scorerId: m.draw!.teamB[0], minute: 30 },
    ];
    const mins = goalMinutes(m);
    expect(mins.map((x) => x.source)).toEqual(["scorecard", "sim", "sim", "scorecard"]);
    expect(mins[1].minute).toBeGreaterThanOrEqual(10);
    expect(mins[2].minute).toBeLessThanOrEqual(30);
    expect(mins[1].minute).toBeLessThanOrEqual(mins[2].minute);
    // An admin-entered minute is used and labelled as such.
    m.detail = { goalMinutes: { b: 22 }, updatedAt: "" };
    expect(goalMinutes(m)[1]).toEqual({ minute: 22, source: "detail" });
  });

  it("MC08 real detailed stats replace simulated ones, field by field", () => {
    const m = randomMatch(5);
    const [a0, a1] = m.draw!.teamA;
    const b0 = m.draw!.teamB[0];
    const goalsA = m.events.filter((e) => e.side === "A" && e.kind !== "own_goal").length;
    const goalsB = m.events.filter((e) => e.side === "B" && e.kind !== "own_goal").length;
    m.detail = {
      sides: { A: { shots: 50, onTarget: goalsA + 9, possession: 58, passes: 301 }, B: { saves: 4 } },
      players: { [a0]: { shots: 13 }, [b0]: { saves: 3 } },
      updatedAt: "2026-12-04T05:00:00Z",
    };
    const d = generateMatchCentre(m);
    checkConsistency(m, d);
    expect(d.sides.A).toMatchObject({ shots: 50, onTarget: goalsA + 9, possession: 58, passes: 301 });
    expect(d.sides.B.possession).toBe(42);
    expect(d.sides.B.saves).toBe(4);
    expect(d.players.find((p) => p.playerId === a0)!.shots).toBe(13);
    expect(d.players.find((p) => p.playerId === b0)!.saves).toBe(3);
    expect(d.real.sides.A).toMatchObject({ shots: true, onTarget: true, possession: true, passes: true, goals: true });
    expect(d.real.sides.A.tackles).toBeUndefined();
    expect(d.real.sides.A.xg).toBeUndefined();
    expect(d.real.sides.B).toMatchObject({ possession: true, saves: true });
    expect(d.real.sides.B.shots).toBeUndefined();
    expect(d.real.players[a0]).toEqual({ shots: true });
    expect(d.real.players[a1]).toBeUndefined();
    expect(d.real.players[b0]).toEqual({ saves: true });
    // B's on target = B goals + A's saves... the 4 saves were made by B's keepers on A's shots.
    expect(d.shots.filter((x) => x.side === "A" && x.result === "saved")).toHaveLength(4);
    expect(goalsB).toBeGreaterThanOrEqual(0);
  });

  it("MC09 a complete shot log is taken as the real totals", () => {
    const m = randomMatch(9);
    m.events = [{ id: "g1", side: "A", kind: "open_play", scorerId: m.draw!.teamA[0], minute: 5 }];
    m.shots = [
      { id: "1", side: "A", outcome: "off", shooterId: m.draw!.teamA[1], keeperId: null, minute: 7, at: "" },
      { id: "2", side: "B", outcome: "saved", shooterId: m.draw!.teamB[1], keeperId: m.draw!.teamA[3], minute: 8, at: "" },
    ];
    m.detail = { shotLogComplete: true, updatedAt: "" };
    const d = generateMatchCentre(m);
    expect(d.sides.A).toMatchObject({ shots: 2, onTarget: 1 });
    expect(d.sides.B).toMatchObject({ shots: 1, onTarget: 1 });
    expect(d.real.sides.A).toMatchObject({ shots: true, onTarget: true, saves: true });
  });
});

describe("Match Centre: Thursday 3 Dec (White 10–5 Red)", () => {
  const d = generateMatchCentre(DEC3);

  it("DEC01 every real fact appears exactly as recorded", () => {
    checkConsistency(DEC3, d);
    expect(d.score).toEqual({ A: 10, B: 5 });
    expect(d.winner).toBe("A");
    expect(d.goals.map((g) => [g.minute, g.side, g.scorerId, g.assistId, g.minuteSource])).toEqual(
      DEC3.events.map((e) => [e.minute, e.side, e.scorerId, e.assistId ?? null, "scorecard"]),
    );
    expect(d.players.find((p) => p.playerId === "savi")).toMatchObject({ motm: true, goals: 3, assists: 3 });
    expect(d.players.find((p) => p.playerId === "sahir")).toMatchObject({ motm: true, goals: 3, assists: 0 });
    expect(d.players.find((p) => p.playerId === "sanjeev")).toMatchObject({ goals: 3, assists: 2 });
    expect(d.players.filter((p) => p.motm).map((p) => p.playerId).sort()).toEqual(["sahir", "savi"]);
    // The one logged miss (Sanjeev, 54′) is in the shot map.
    expect(d.shots.find((x) => x.source === "log")).toMatchObject({ minute: 54, shooterId: "sanjeev", result: "off", side: "A" });
  });

  it("DEC02 numbers fit a 10–5 night", () => {
    expect(d.sides.A.onTarget).toBeGreaterThanOrEqual(10);
    expect(d.sides.B.onTarget).toBeGreaterThanOrEqual(5);
    for (const s of ["A", "B"] as Side[]) {
      expect(d.sides[s].shots).toBeGreaterThanOrEqual(SIM_SHOTS.min);
      expect(d.sides[s].shots).toBeLessThanOrEqual(SIM_SHOTS.max);
    }
    const top = (s: Side) => [...d.players.filter((p) => p.side === s)].sort((a, b) => b.rating - a.rating)[0].playerId;
    expect(top("A")).toBe("savi");
    expect(top("B")).toBe("sahir");
  });
});
