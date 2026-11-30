import { describe, expect, it } from "vitest";
import { captaincyNews, liveOwnership, liveSelection } from "./captaincy";
import type { LeagueState } from "./types";

const base = (over: Partial<LeagueState>): LeagueState =>
  ({ schemaVersion: 2, version: 1, settings: {} as LeagueState["settings"], matchDays: [], audit: [], users: [], seriesCreated: [], ...over }) as LeagueState;
const md = (id: string, at: string, caps: (string | null)[], status = "played") =>
  ({ id, date: at.slice(0, 10), createdAt: at, kickoffAt: at, status, events: [], selections: caps.map((c, i) => ({ selectorId: `u${i}`, picks: [], captain: c, submittedAt: at })) }) as unknown as LeagueState["matchDays"][number];
const user = (captain: string | null, picks: string[] = ["vikram"], at = "2026-11-10T00:00:00Z") =>
  ({ id: Math.random().toString(36), squadHistory: [{ picks, at, captain }] }) as unknown as LeagueState["users"][number];

describe("live selection (this gameweek)", () => {
  it("L01 counts every manager's current seven; removed sevens don't count", () => {
    const s = base({ users: [user("inder", ["inder", "vikram"]), user("vikram", ["inder", "archit"]), user(null, [])] });
    const live = liveSelection(s);
    expect(live.teams).toBe(2);
    expect(live.selected).toEqual({ inder: 2, vikram: 1, archit: 1 });
    expect(live.captained).toEqual({ inder: 1, vikram: 1 });
    expect(liveOwnership(live)).toEqual({ inder: 1, vikram: 0.5, archit: 0.5 });
  });
});

describe("captaincyNews", () => {
  it("N01 headlines the most-selected player now, not last season's most-captained", () => {
    const s = base({
      // Archit wore the most armbands in played weeks…
      matchDays: [md("m1", "2026-11-19T22:00:00Z", ["archit", "archit", "archit"])],
      // …but this gameweek Inder is in every seven and Vikram has the armband most.
      users: [user("vikram", ["inder", "vikram"]), user("vikram", ["inder", "vikram", "archit"]), user("inder", ["inder"])],
    });
    const n = captaincyNews(s)!;
    expect(n.playerId).toBe("inder");
    expect(n).toMatchObject({ teams: 3, selectedBy: 3, captainedBy: 1, topCaptain: { playerId: "vikram", count: 2 }, seasonArmbands: 0 });
    expect(n.board.map((b) => b.playerId)).toEqual(["inder", "vikram", "archit"]);
  });

  it("N02 moves the moment someone saves a change", () => {
    const a = user("archit", ["archit", "inder"]);
    const b = user("archit", ["archit"]);
    const s = base({ users: [a, b] });
    expect(captaincyNews(s)!.playerId).toBe("archit");
    (b.squadHistory as unknown as unknown[]).push({ picks: ["inder"], at: "2026-11-28T00:00:00Z", captain: "inder" });
    (a.squadHistory as unknown as unknown[]).push({ picks: ["inder", "vikram"], at: "2026-11-28T00:00:00Z", captain: "inder" });
    expect(captaincyNews(s)!).toMatchObject({ playerId: "inder", selectedBy: 2, topCaptain: { playerId: "inder", count: 2 } });
  });

  it("N03 no sevens: null", () => {
    expect(captaincyNews(base({ users: [user(null, [])] }))).toBeNull();
  });
});
