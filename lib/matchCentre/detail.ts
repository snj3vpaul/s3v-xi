/**
 * Admin-entered detailed stats: cleaning and validation. Real values replace
 * simulated ones field by field (see generate.ts), so they must be consistent
 * with the scorecard they sit beside.
 */
import { playerName } from "@/config/club";
import type { DetailPlayerStats, DetailSideStats, MatchDay, MatchDetail, Side } from "@/lib/league/types";

const SIDE_FIELDS = ["shots", "onTarget", "possession", "passes", "tackles", "saves"] as const satisfies readonly (keyof DetailSideStats)[];
const PLAYER_FIELDS = ["shots", "saves"] as const satisfies readonly (keyof DetailPlayerStats)[];
const SIDE_NAME: Record<Side, string> = { A: "White", B: "Red" };
const LIMIT = { shots: 120, onTarget: 120, possession: 100, passes: 1500, tackles: 200, saves: 120 } as const;

export type DetailInput = Omit<MatchDetail, "updatedAt">;

const isOwnGoal = (e: MatchDay["events"][number]) => e.kind === "own_goal" || (e.kind === "deflection" && (e.deflectionRuling ?? "own_goal") === "own_goal");

function num(v: unknown, max: number, what: string, issues: string[]): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isInteger(n) || n < 0 || n > max) {
    issues.push(`${what} must be a whole number from 0 to ${max}.`);
    return undefined;
  }
  return n;
}

/**
 * Clean an admin's input into a MatchDetail, or return the problems. Empty
 * fields are dropped (they stay simulated). Checks:
 *  - on target ≥ goals scored (own goals aren't shots), shots ≥ on target;
 *  - on target ≥ goals + the other side's saves, when both are entered;
 *  - possession adds up to 100 when both sides are entered;
 *  - a player's shots ≥ their goals, and only players on the team sheet;
 *  - minutes only for goals the scorecard has no minute for.
 */
export function cleanDetail(
  m: Pick<MatchDay, "events" | "draw" | "shots">,
  input: DetailInput,
  nowIso: string,
): { detail: MatchDetail | null; issues: string[] } {
  const issues: string[] = [];
  const teams: Record<Side, string[]> = { A: [...(m.draw?.teamA ?? [])], B: [...(m.draw?.teamB ?? [])] };
  if (m.draw?.floater) teams[m.draw.floaterFirstHalf ?? "A"].push(m.draw.floater);
  const goals: Record<Side, number> = { A: 0, B: 0 };
  for (const e of m.events) if (!isOwnGoal(e)) goals[e.side]++;

  const sides: Partial<Record<Side, DetailSideStats>> = {};
  for (const s of ["A", "B"] as Side[]) {
    const raw = (input.sides?.[s] ?? {}) as Record<string, unknown>;
    const out: DetailSideStats = {};
    for (const f of SIDE_FIELDS) {
      const v = num(raw[f], LIMIT[f], `${SIDE_NAME[s]} ${f === "onTarget" ? "on target" : f}`, issues);
      if (v !== undefined) out[f] = v;
    }
    if (Object.keys(out).length) sides[s] = out;
  }
  for (const s of ["A", "B"] as Side[]) {
    const o = sides[s];
    const theirSaves = sides[s === "A" ? "B" : "A"]?.saves;
    const n = SIDE_NAME[s];
    if (o?.onTarget != null && o.onTarget < goals[s]) issues.push(`${n} on target (${o.onTarget}) can't be fewer than their ${goals[s]} goals.`);
    if (o?.shots != null && o.onTarget != null && o.shots < o.onTarget) issues.push(`${n} shots (${o.shots}) can't be fewer than shots on target (${o.onTarget}).`);
    if (o?.shots != null && o.shots < goals[s]) issues.push(`${n} shots (${o.shots}) can't be fewer than their ${goals[s]} goals.`);
    if (o?.onTarget != null && theirSaves != null && o.onTarget < goals[s] + theirSaves)
      issues.push(`${n} on target (${o.onTarget}) must be at least their ${goals[s]} goals plus the ${theirSaves} saves ${SIDE_NAME[s === "A" ? "B" : "A"]} made.`);
  }
  if (sides.A?.possession != null && sides.B?.possession != null && sides.A.possession + sides.B.possession !== 100)
    issues.push("Possession must add up to 100%. Enter one side only and the other gets the rest.");

  const players: Record<string, DetailPlayerStats> = {};
  for (const [id, raw] of Object.entries(input.players ?? {})) {
    const side = (["A", "B"] as Side[]).find((s) => teams[s].includes(id));
    if (!side) {
      issues.push(`${playerName(id)} isn't on this team sheet.`);
      continue;
    }
    const out: DetailPlayerStats = {};
    for (const f of PLAYER_FIELDS) {
      const v = num((raw as Record<string, unknown>)?.[f], LIMIT[f], `${playerName(id)} ${f}`, issues);
      if (v !== undefined) out[f] = v;
    }
    const scored = m.events.filter((e) => e.scorerId === id && !isOwnGoal(e)).length;
    if (out.shots != null && out.shots < scored) issues.push(`${playerName(id)} scored ${scored}, so needs at least ${scored} shots.`);
    if (Object.keys(out).length) players[id] = out;
  }
  for (const s of ["A", "B"] as Side[]) {
    const sum = (f: keyof DetailPlayerStats) => teams[s].reduce((a, id) => a + (players[id]?.[f] ?? 0), 0);
    const o = sides[s];
    if (o?.shots != null && sum("shots") > o.shots) issues.push(`${SIDE_NAME[s]} players' shots add up to ${sum("shots")}, more than the side's ${o.shots}.`);
    if (o?.saves != null && sum("saves") > o.saves) issues.push(`${SIDE_NAME[s]} keepers' saves add up to ${sum("saves")}, more than the side's ${o.saves}.`);
  }

  const goalMinutes: Record<string, number> = {};
  for (const [id, v] of Object.entries(input.goalMinutes ?? {})) {
    const e = m.events.find((x) => x.id === id);
    if (!e) {
      issues.push("A goal wasn't found on this scorecard. Reload and try again.");
      continue;
    }
    if (e.minute != null) continue; // the scorecard's own minute always wins
    const n = num(v, 75, "Goal minute", issues);
    if (n !== undefined) {
      if (n < 1) issues.push("Goal minutes start at 1.");
      else goalMinutes[id] = n;
    }
  }

  const detail: MatchDetail = {
    ...(Object.keys(sides).length ? { sides } : {}),
    ...(Object.keys(players).length ? { players } : {}),
    ...(Object.keys(goalMinutes).length ? { goalMinutes } : {}),
    ...(input.shotLogComplete ? { shotLogComplete: true } : {}),
    updatedAt: nowIso,
  };
  if (input.shotLogComplete && !(m.shots ?? []).length) issues.push("There's no live shot log for this match to mark as complete.");
  const empty = Object.keys(detail).length === 1;
  return { detail: issues.length || empty ? null : detail, issues };
}
