/**
 * Pick 7 v2 — balanced picking. Pure: no I/O, no clock.
 *
 *   1. Formation: seven picks, each position within FORMATION_RANGE (DEF 1–3 · CM 1–3 · CAM 0–2 · ATT 1–3).
 *   2. Star budget: the seven's stars may total at most PICK7.starBudget.
 *      A team pushed over budget by a re-rating stays legal; changes to it may
 *      only bring the total down until it fits again.
 *   3. Ownership re-rating: after each locked week (from RULES_V2_FROM), a player in
 *      more than 60% of locked sevens gains a star and one in fewer than 10%
 *      loses one, within 1–3. Ratings are derived from history, never stored.
 */
import { CLUB, FORMATION_RANGE, PICK7, POSITIONS, POSITION_LABEL, ROSTER, getPlayer, type Position, type Stars } from "@/config/club";
import { RULES_V2_FROM } from "@/lib/scoring/rules";
import type { MatchDay } from "./types";

export type StarMap = Record<string, Stars>;

const clamp = (n: number): Stars => Math.max(1, Math.min(3, n)) as Stars;

export function baseStars(): StarMap {
  const out: StarMap = {};
  for (const p of ROSTER) out[p.id] = p.stars;
  return out;
}

/** Share of locked sevens (0..1) that included each player, for one drawn match. */
export function ownership(m: Pick<MatchDay, "selections">): Record<string, number> {
  const n = m.selections.length;
  const out: Record<string, number> = {};
  if (!n) return out;
  for (const s of m.selections) for (const id of new Set(s.picks)) out[id] = (out[id] ?? 0) + 1;
  for (const id of Object.keys(out)) out[id] /= n;
  return out;
}

/** Drawn v2 match days in kick-off order — the ones whose ownership re-rates players. */
function ratingMatches(matchDays: readonly MatchDay[], beforeIso?: string): MatchDay[] {
  return matchDays
    // Sevens are locked by a legacy draw, or stored with the scorecard (team-sheet weeks).
    .filter((m) => m.selections.length > 0 && m.date >= RULES_V2_FROM && (!beforeIso || m.kickoffAt < beforeIso))
    .sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt) || a.createdAt.localeCompare(b.createdAt));
}

/**
 * Star ratings as they stand now (or just before `beforeIso`): base stars,
 * nudged by ownership after every drawn match.
 */
export function currentStars(matchDays: readonly MatchDay[], beforeIso?: string): StarMap {
  const stars = baseStars();
  for (const m of ratingMatches(matchDays, beforeIso)) {
    if (m.selections.length < PICK7.minTeamsToRerate) continue;
    const own = ownership(m);
    for (const p of ROSTER) {
      if (!p.position) continue;
      const share = own[p.id] ?? 0;
      if (share > PICK7.riseAbove) stars[p.id] = clamp(stars[p.id] + 1);
      else if (share < PICK7.fallBelow) stars[p.id] = clamp(stars[p.id] - 1);
    }
  }
  return stars;
}

export const starsTotal = (picks: readonly string[], stars: StarMap) => picks.reduce((s, id) => s + (stars[id] ?? 0), 0);

export function positionCounts(picks: readonly string[]): Record<Position, number> {
  const c: Record<Position, number> = { DEF: 0, CM: 0, CAM: 0, ATT: 0 };
  for (const id of picks) {
    const pos = getPlayer(id)?.position;
    if (pos) c[pos] += 1;
  }
  return c;
}

const SEVEN = CLUB.picksPerSelector;

/** True when the picks are seven different pickable players with every position in its range. */
export function isFormationValid(picks: readonly string[]): boolean {
  const unique = new Set(picks);
  if (unique.size !== picks.length || picks.length !== SEVEN) return false;
  if (picks.some((id) => !getPlayer(id)?.position)) return false;
  const c = positionCounts(picks);
  return POSITIONS.every((p) => c[p] >= FORMATION_RANGE[p].min && c[p] <= FORMATION_RANGE[p].max);
}

/**
 * Whether a part-built seven (no duplicates, up to seven) can still be
 * finished: no position over its max, and enough seats left for every
 * position still under its min.
 */
export function canComplete(counts: Record<Position, number>): boolean {
  let used = 0;
  let owed = 0;
  for (const p of POSITIONS) {
    if (counts[p] > FORMATION_RANGE[p].max) return false;
    used += counts[p];
    owed += Math.max(0, FORMATION_RANGE[p].min - counts[p]);
  }
  return used <= SEVEN && used + owed <= SEVEN;
}

/** Can a player in `pos` be added to `picks` straight away (no swap needed)? */
export function canAdd(picks: readonly string[], pos: Position): boolean {
  const c = positionCounts(picks);
  c[pos] += 1;
  return picks.length < SEVEN && canComplete(c);
}

/** Which of `picks` could make way for a player in `inPos`, keeping the seven finishable. */
export function swapOptions(picks: readonly string[], inPos: Position): string[] {
  return picks.filter((outId) => {
    const outPos = getPlayer(outId)?.position;
    if (!outPos) return true;
    const c = positionCounts(picks);
    c[outPos] -= 1;
    c[inPos] += 1;
    return canComplete(c);
  });
}

/** Positions that still need someone before the seven is legal, with how many. */
export function stillNeeded(picks: readonly string[]): { pos: Position; short: number }[] {
  const c = positionCounts(picks);
  return POSITIONS.map((pos) => ({ pos, short: Math.max(0, FORMATION_RANGE[pos].min - c[pos]) })).filter((x) => x.short > 0);
}

export interface TeamCheck {
  valid: boolean;
  errors: string[];
  starsTotal: number;
  counts: Record<Position, number>;
  /** Over budget, but allowed because it's no worse than the team it replaces. */
  grandfathered: boolean;
}

/**
 * Full validation of a seven. Used by the picker (live) and by the server
 * (authoritative). `previous` is the user's current saved seven, if any.
 */
export function checkTeam(picks: readonly string[], stars: StarMap, previous?: readonly string[] | null): TeamCheck {
  const errors: string[] = [];
  const counts = positionCounts(picks);
  if (new Set(picks).size !== picks.length) errors.push("Each player can only be picked once.");
  for (const id of picks) {
    const p = getPlayer(id);
    if (!p) errors.push(`Unknown player "${id}".`);
    else if (!p.position) errors.push(`${p.name} isn't available in Pick 7.`);
  }
  if (picks.length !== SEVEN) errors.push(`Pick ${SEVEN} players (${picks.length}/${SEVEN})`);
  for (const pos of POSITIONS) {
    const r = FORMATION_RANGE[pos];
    if (counts[pos] > r.max) errors.push(`${POSITION_LABEL[pos].many}: ${counts[pos]}, at most ${r.max}`);
    else if (counts[pos] < r.min) errors.push(`${POSITION_LABEL[pos].many}: ${counts[pos]}, at least ${r.min}`);
  }
  const total = starsTotal(picks, stars);
  let grandfathered = false;
  if (total > PICK7.starBudget) {
    const prevTotal = previous && isFormationValid(previous) ? starsTotal(previous, stars) : null;
    if (prevTotal !== null && total <= prevTotal) grandfathered = true;
    else errors.push(`Over budget by ${total - PICK7.starBudget}★`);
  }
  return { valid: errors.length === 0, errors, starsTotal: total, counts, grandfathered };
}

/** Keep the players from an old seven that still fit (positioned, within each max, seven at most), in order. */
export function fitToFormation(picks: readonly string[]): string[] {
  const out: string[] = [];
  for (const id of new Set(picks)) {
    const pos = getPlayer(id)?.position;
    if (pos && canAdd(out, pos)) out.push(id);
  }
  return out;
}

/**
 * The seven's shape as a football formation, back to front, FPL-style:
 * DEF-CM-CAM-ATT, leaving out an empty CAM line (so 3-1-3, 2-2-1-2, 1-3-2-1).
 */
export function formationName(counts: Record<Position, number>): string {
  return POSITIONS.filter((p) => p !== "CAM" || counts.CAM > 0)
    .map((p) => counts[p])
    .join("-");
}

/** Every legal shape for a seven within FORMATION_RANGE, grouped by back line (most defenders first), like FPL's list. */
export function allFormations(): { counts: Record<Position, number>; name: string }[] {
  const out: { counts: Record<Position, number>; name: string }[] = [];
  const r = FORMATION_RANGE;
  for (let d = r.DEF.min; d <= r.DEF.max; d++)
    for (let c = r.CM.min; c <= r.CM.max; c++)
      for (let m = r.CAM.min; m <= r.CAM.max; m++) {
        const a = SEVEN - d - c - m;
        if (a < r.ATT.min || a > r.ATT.max) continue;
        const counts = { DEF: d, CM: c, CAM: m, ATT: a };
        out.push({ counts, name: formationName(counts) });
      }
  return out.sort((x, y) => y.counts.DEF - x.counts.DEF || y.counts.CM - x.counts.CM || y.counts.CAM - x.counts.CAM);
}
