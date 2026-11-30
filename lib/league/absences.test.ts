import { describe, expect, it } from "vitest";
import { createMatchDay, deleteAbsence, initialState, outForMatch, setAbsence, setAvailability, type Ctx } from "./ledger";
import { squadNews } from "./squadNews";
import type { LeagueState } from "./types";

let n = 0;
const at = (iso: string): Ctx => ({ now: new Date(iso), newId: () => `ab-${++n}` });

/** Weekly fixtures 3, 10, 17, 24 Dec (Thu 10 pm Toronto = Fri 03:00 UTC). */
function league(): LeagueState {
  let s = initialState();
  for (const d of ["2026-12-03", "2026-12-10", "2026-12-17", "2026-12-24"]) s = createMatchDay(s, { date: d }, at("2026-11-30T12:00:00Z")).state;
  return s;
}
const md = (s: LeagueState, date: string) => s.matchDays.find((m) => m.date === date)!;

describe("absences (travelling, injured)", () => {
  it("AB01 an absence covers every match day in its dates, and only those", () => {
    let s = league();
    s = setAbsence(s, { playerId: "vineet", reason: "travel", from: "2026-12-05", until: "2026-12-18", note: "India trip" }, at("2026-11-30T12:00:00Z"));
    expect(outForMatch(s, md(s, "2026-12-03")).vineet).toBeUndefined();
    expect(outForMatch(s, md(s, "2026-12-10")).vineet).toMatchObject({ reason: "travel", until: "2026-12-18", note: "India trip" });
    expect(outForMatch(s, md(s, "2026-12-17")).vineet).toBeDefined();
    expect(outForMatch(s, md(s, "2026-12-24")).vineet).toBeUndefined();
    expect(s.audit.at(-1)?.action).toBe("absence.set");
  });

  it("AB02 until further notice covers everything after the start", () => {
    let s = league();
    s = setAbsence(s, { playerId: "abrar", reason: "injury", from: "2026-12-01", until: null }, at("2026-11-30T12:00:00Z"));
    for (const d of ["2026-12-03", "2026-12-24"]) expect(outForMatch(s, md(s, d)).abrar?.reason).toBe("injury");
  });

  it("AB03 rejects bad input", () => {
    const s = league();
    const c = at("2026-11-30T12:00:00Z");
    expect(() => setAbsence(s, { playerId: "nobody", reason: "travel", from: "2026-12-01" }, c)).toThrow();
    expect(() => setAbsence(s, { playerId: "vineet", reason: "travel", from: "2026-12-10", until: "2026-12-01" }, c)).toThrow(/before they leave/);
    expect(() => setAbsence(s, { playerId: "vineet", reason: "travel", from: "next week" }, c)).toThrow();
  });

  it("AB04 week flags still show, and an absence wins when both exist", () => {
    let s = league();
    const m = md(s, "2026-12-03");
    s = setAvailability(s, { matchId: m.id, playerId: "savi", out: true, note: "Work", by: "admin" }, at("2026-11-30T12:00:00Z"));
    s = setAbsence(s, { playerId: "savi", reason: "travel", from: "2026-12-01", until: "2026-12-05" }, at("2026-11-30T12:00:00Z"));
    expect(outForMatch(s, md(s, "2026-12-03")).savi).toMatchObject({ reason: "travel" });
  });

  it("AB05 squad news: who to take out, who's back, what's coming up", () => {
    let s = league();
    const c = at("2026-11-30T12:00:00Z");
    s = setAbsence(s, { playerId: "vineet", reason: "travel", from: "2026-12-01", until: "2026-12-05" }, c); // misses 3 Dec only
    s = setAbsence(s, { playerId: "tadas", reason: "travel", from: "2026-12-14", until: "2026-12-20" }, c); // misses 17 Dec
    // Before the 3 Dec deadline
    let news = squadNews(s, new Date("2026-12-01T12:00:00Z"));
    expect(news.match?.date).toBe("2026-12-03");
    expect(news.away.map((a) => a.playerId)).toEqual(["vineet"]);
    expect(news.away[0].until).toBe("back after Dec 5");
    expect(news.later.map((a) => a.playerId)).toEqual(["tadas"]);
    // After the 3 Dec kick-off, the 10 Dec week is next: Vineet is back.
    news = squadNews(s, new Date("2026-12-04T12:00:00Z"));
    expect(news.match?.date).toBe("2026-12-10");
    expect(news.away).toEqual([]);
    expect(news.back).toEqual(["vineet"]);
  });

  it("AB06 removing an absence clears it everywhere", () => {
    let s = league();
    s = setAbsence(s, { playerId: "harry", reason: "personal", from: "2026-12-01", until: "2026-12-31" }, at("2026-11-30T12:00:00Z"));
    const id = s.absences![0].id;
    s = deleteAbsence(s, id, at("2026-11-30T13:00:00Z"));
    expect(outForMatch(s, md(s, "2026-12-10")).harry).toBeUndefined();
    expect(s.audit.at(-1)?.action).toBe("absence.delete");
  });
});
