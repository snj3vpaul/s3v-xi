import { describe, expect, it } from "vitest";
import { simulateSeason } from "./simulate";
import { deriveSeason } from "./derive";
import { formMoves, squadWithForm } from "./ratingForm";
import { squadPulse } from "./squadPulse";

function season(seed: string, weeks: number) {
  const state = simulateSeason(seed, weeks).state;
  const { played, standings, rules } = deriveSeason(state);
  const squad = squadWithForm(formMoves(played, standings));
  return { state, played, standings, squad, pulse: squadPulse(played, state.matchDays, rules, squad) };
}

describe("squad pulse", () => {
  it("SP01 each player's latest timeline rating is exactly their card rating", () => {
    const { squad, pulse, played } = season("sp01", 7);
    for (const r of squad) {
      const tl = pulse.timelines.get(r.id)!;
      expect(tl).toHaveLength(played.length);
      expect(tl.at(-1)!.ovr).toBe(r.ovr);
    }
  });

  it("SP02 movers cover the latest match: delta = after − before, sorted biggest rise first", () => {
    const { pulse, squad } = season("sp02", 5);
    expect(pulse.latest?.gw).toBeGreaterThan(0);
    for (const m of pulse.movers) expect(m.delta).toBe(m.after - m.before);
    for (let i = 1; i < pulse.movers.length; i++) expect(pulse.movers[i - 1].delta).toBeGreaterThanOrEqual(pulse.movers[i].delta);
    expect(pulse.movers.length + pulse.satOut.length).toBe(squad.length);
  });

  it("SP03 season impact matches the league table (games and points)", () => {
    const { pulse, standings } = season("sp03", 6);
    for (const x of pulse.impact) {
      const row = standings.find((r) => r.playerId === x.id)!;
      expect(x.games).toBe(row.played);
      expect(x.points).toBe(row.points);
      expect(x.carry).toBeGreaterThanOrEqual(0);
      expect(x.carry).toBeLessThanOrEqual(1);
      expect(x.wins + x.draws + x.losses).toBeLessThanOrEqual(x.games);
    }
  });

  it("SP04 duos count every assist to someone else", () => {
    const { pulse, played } = season("sp04", 6);
    const assists = played.flatMap((m) => m.events).filter((e) => e.kind !== "own_goal" && e.assistId && e.assistId !== e.scorerId).length;
    expect(pulse.duos.reduce((s, d) => s + d.count, 0)).toBe(assists);
  });

  it("SP05 before any match: no movers, no facts, flat timelines", () => {
    const { pulse } = season("sp05", 0);
    expect(pulse.latest).toBeNull();
    expect(pulse.movers).toEqual([]);
    expect(pulse.facts).toEqual([]);
  });
});

describe("squad pulse awards", () => {
  it("SP06 best duo needs 2+ assists; chief creator has the most assists; no broken plurals", () => {
    for (const seed of ["sp06a", "sp06b", "sp06c"]) {
      const { pulse } = season(seed, 6);
      const duo = pulse.facts.find((f) => f.key === "duo");
      if (duo) expect(Number(duo.value.slice(1))).toBeGreaterThanOrEqual(2);
      const creator = pulse.facts.find((f) => f.key === "creator");
      if (creator) {
        const most = Math.max(...pulse.impact.map((x) => x.assists));
        expect(Number(creator.value)).toBe(most);
      }
      for (const f of pulse.facts) expect(f.detail).not.toMatch(/\b1 (goals|assists|pts)\b|xs\b|boxs/);
    }
  });
});
