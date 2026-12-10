/**
 * The real Thursday 3 Dec 2026 scorecard (White 10–5 Red), copied from the
 * live match report for tests. Event ids are local to this fixture.
 */
import type { DrawResult, GoalEvent, GoalStyle, MatchDay } from "@/lib/league/types";
import type { GenMatch } from "../generate";

const WHITE = ["archit", "ghous", "harpreet", "jedi", "sanjeev", "savi", "shakeel", "vineet"];
const RED = ["danish", "gurnaam", "navneet", "raunak", "robin", "sahir", "tadas", "vikram"];

/** [minute, side, scorer, style, assist] in scorecard order. */
const GOALS: [number, "A" | "B", string, GoalStyle, string | null][] = [
  [9, "B", "sahir", "tap_in", "robin"],
  [13, "A", "ghous", "inside_box", "sanjeev"],
  [18, "B", "tadas", "header", "raunak"],
  [20, "A", "sanjeev", "inside_box", "archit"],
  [28, "A", "sanjeev", "inside_box", "ghous"],
  [31, "A", "jedi", "inside_box", "savi"],
  [38, "A", "savi", "header", "harpreet"],
  [48, "A", "archit", "outside_d", "savi"],
  [50, "A", "savi", "counter", "ghous"],
  [53, "B", "sahir", "tap_in", "navneet"],
  [53, "A", "jedi", "inside_box", "savi"],
  [55, "B", "sahir", "inside_box", "tadas"],
  [55, "A", "savi", "header", "sanjeev"],
  [57, "B", "danish", "tap_in", "tadas"],
  [59, "A", "sanjeev", "volley", null],
];

export const DEC3_EVENTS: GoalEvent[] = GOALS.map(([minute, side, scorerId, style, assistId], i) => ({
  id: `d3-g${String(i + 1).padStart(2, "0")}`,
  side,
  kind: "open_play",
  scorerId,
  assistId,
  minute,
  style,
}));

export const DEC3: GenMatch & Pick<MatchDay, "date" | "kickoffAt" | "status"> = {
  id: "717d08df-fd0c-4f61-b9ab-33330e382ae3",
  date: "2026-12-03",
  kickoffAt: "2026-12-04T03:00:00.000Z",
  status: "played",
  attendees: [...WHITE, ...RED],
  draw: { algorithm: "manual", teamA: WHITE, teamB: RED, floater: null, floaterFirstHalf: null, perSide: 8 } as unknown as DrawResult,
  events: DEC3_EVENTS,
  motm: { A: "savi", B: "sahir" },
  fairPlayLost: [],
  rotationMissed: [],
  noResult: false,
  shots: [{ id: "d3-s1", side: "A", outcome: "off", shooterId: "sanjeev", keeperId: null, minute: 54, at: "2026-12-04T03:54:00.000Z" }],
};
