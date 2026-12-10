/**
 * Match Centre generator: plausible pro-style stats for an amateur indoor match.
 *
 * PURE and DETERMINISTIC. Given the same match (and the same GEN_VERSION) it
 * always returns the same numbers, so a match page never changes on reload.
 * Nothing it makes is stored; pages call it on every request, like standings.
 *
 * Real data always wins:
 *  - every scorecard goal is a shot at its real minute, with its real scorer and assist;
 *  - live shot-log entries (MatchDay.shots) are kept as they were tapped in;
 *  - an admin's detailed stats (MatchDay.detail) become the targets, field by field.
 * The simulator only fills in what nobody recorded, and stays consistent with it:
 * on target ≥ goals, saves = shots on target that didn't go in, the MOTM tops
 * their side's ratings, and the winner usually (not always) leads on xG.
 */
import { getPlayer, type Position } from "@/config/club";
import { mulberry32 } from "@/lib/random";
import { scoreline, scoreMatch, winnerOf } from "@/lib/scoring/rules";
import type { GoalEvent, MatchDay, Side } from "@/lib/league/types";
import {
  FULL_TIME,
  HEAT_COLS,
  HEAT_ROWS,
  PITCH,
  type KeeperStint,
  type MatchCentreData,
  type McGoal,
  type McPlayer,
  type McShot,
  type McSide,
  type Radar,
  type ShotResult,
} from "./types";

/** Bump only on purpose: it re-rolls every simulated number on every match. */
export const GEN_VERSION = 1;

/** Shots per side when nobody counted them. */
export const SIM_SHOTS = { min: 25, max: 45 } as const;

/** How often the winner should lead on xG (the rest are "smash and grab" nights). */
export const WINNER_LEADS_XG = 0.78;

const SIDES: readonly Side[] = ["A", "B"];
const other = (s: Side): Side => (s === "A" ? "B" : "A");

/** The parts of a match day the generator reads. */
export type GenMatch = Pick<MatchDay, "id" | "events" | "attendees" | "draw"> &
  Partial<Pick<MatchDay, "date" | "rulesVersion" | "motm" | "fairPlayLost" | "rotationMissed" | "noResult" | "shots" | "detail">>;

// ---------------------------------------------------------------------------
// Randomness
// ---------------------------------------------------------------------------

/** FNV-1a, 32-bit. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

type Rng = () => number;
/** One independent stream per concern, so changing one doesn't reshuffle the rest. */
const stream = (matchId: string, label: string): Rng => mulberry32(hashString(`rsfc-mc|v${GEN_VERSION}|${matchId}|${label}`));
const between = (r: Rng, a: number, b: number) => a + r() * (b - a);
const intBetween = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const round = (v: number, dp = 2) => Math.round(v * 10 ** dp) / 10 ** dp;
function gauss(r: Rng): number {
  const u = Math.max(r(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}
function shuffle<T>(r: Rng, xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function weighted<T>(r: Rng, items: readonly T[], weight: (t: T) => number): T {
  const total = items.reduce((s, t) => s + Math.max(0, weight(t)), 0);
  if (total <= 0) return items[Math.floor(r() * items.length)];
  let x = r() * total;
  for (const t of items) {
    x -= Math.max(0, weight(t));
    if (x <= 0) return t;
  }
  return items[items.length - 1];
}
/** Integer split of `total` in proportion to weights (largest remainder). */
function apportion(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map((w) => (w / sum) * total);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0 && order.length; k = (k + 1) % order.length, left--) out[order[k][1]]++;
  return out;
}

// ---------------------------------------------------------------------------
// Pitch geometry & xG
// ---------------------------------------------------------------------------

const GOAL = { x: PITCH.length, y: PITCH.width / 2 };

/** Angle (radians) the goal mouth subtends from a point. */
function mouthAngle(x: number, y: number): number {
  const dx = Math.max(0.2, GOAL.x - x);
  const a1 = Math.atan2(GOAL.y - PITCH.goalWidth / 2 - y, dx);
  const a2 = Math.atan2(GOAL.y + PITCH.goalWidth / 2 - y, dx);
  return Math.abs(a2 - a1);
}

/**
 * Small-pitch xG: falls off with distance, scaled by how much of the goal the
 * shooter can see. ~0.45 from 2 m, ~0.25 from 5 m, ~0.1 from 10 m, ~0.03 from 16 m.
 */
export function xgAt(x: number, y: number, opts: { header?: boolean; penalty?: boolean } = {}): number {
  if (opts.penalty) return 0.72;
  const d = Math.hypot(GOAL.x - x, GOAL.y - y);
  const central = 2 * Math.atan(PITCH.goalWidth / 2 / Math.max(d, 0.5));
  const view = Math.pow(clamp(mouthAngle(x, y) / central, 0.05, 1), 0.6);
  let xg = 0.62 * Math.exp(-d / 5.2) * view;
  if (opts.header) xg *= 0.7;
  return round(clamp(xg, 0.015, 0.9), 3);
}

/** Distance range (m) by what kind of shot it was. */
function distanceRange(e: GoalEvent | null, result: ShotResult): [number, number] {
  if (e) {
    if (e.kind === "free_kick") return [8, 14];
    switch (e.style) {
      case "tap_in":
      case "rebound":
        return [1, 3.5];
      case "header":
        return [2, 6];
      case "inside_box":
        return [2.5, 6];
      case "outside_d":
        return [7, 15];
      case "volley":
        return [3.5, 10];
      case "chip":
        return [6, 14];
      case "solo":
      case "counter":
        return [3, 8];
      default:
        return e.kind === "header" ? [2, 6] : [1.5, 9];
    }
  }
  if (result === "saved") return [3, 13];
  if (result === "woodwork") return [3, 12];
  if (result === "blocked") return [4, 14];
  return [4, 18];
}

function placeShot(r: Rng, e: GoalEvent | null, result: ShotResult, quality: number): { x: number; y: number } {
  if (e?.kind === "penalty") return { x: GOAL.x - PITCH.boxDepth, y: GOAL.y };
  if (e?.style === "corner") return { x: GOAL.x - between(r, 0.3, 1.2), y: r() < 0.5 ? between(r, 0.5, 2) : PITCH.width - between(r, 0.5, 2) };
  const [lo, hi] = distanceRange(e, result);
  // Goals skew close; better sides get a bit closer.
  const t = e ? Math.pow(r(), 1.4) : r();
  const d = clamp((lo + t * (hi - lo)) / quality, 0.8, 22);
  const theta = gauss(r) * 0.5;
  return {
    x: round(clamp(GOAL.x - d * Math.cos(theta), PITCH.length / 2 + 0.5, PITCH.length - 0.3), 2),
    y: round(clamp(GOAL.y + d * Math.sin(theta), 0.4, PITCH.width - 0.4), 2),
  };
}

// ---------------------------------------------------------------------------
// Minutes
// ---------------------------------------------------------------------------

/**
 * Goal minutes: the scorecard's where recorded, then any an admin added, and
 * the rest drawn between their recorded neighbours so the order still reads
 * like the scorecard.
 */
export function goalMinutes(m: GenMatch): { minute: number; source: McGoal["minuteSource"] }[] {
  const r = stream(m.id, "minutes");
  const known = m.events.map((e) =>
    e.minute != null ? { minute: e.minute, source: "scorecard" as const } : m.detail?.goalMinutes?.[e.id] != null ? { minute: m.detail.goalMinutes[e.id], source: "detail" as const } : null,
  );
  const out: { minute: number; source: McGoal["minuteSource"] }[] = [];
  for (let i = 0; i < known.length; ) {
    const k = known[i];
    if (k) {
      out.push(k);
      i++;
      continue;
    }
    let j = i;
    while (j < known.length && !known[j]) j++;
    const prev = out.at(-1)?.minute ?? 1;
    const next = known[j]?.minute ?? FULL_TIME;
    const lo = Math.min(prev, next);
    const hi = Math.max(prev, next, lo);
    const drawn = Array.from({ length: j - i }, () => intBetween(r, Math.max(1, lo), Math.max(1, Math.min(hi, FULL_TIME + 5)))).sort((a, b) => a - b);
    for (const minute of drawn) out.push({ minute, source: "sim" });
    i = j;
  }
  return out;
}

/** A side's attacking spells: a base rate plus three seeded bumps. Used to time simulated shots. */
function intensity(r: Rng): (minute: number) => number {
  const bumps = Array.from({ length: 3 }, () => ({ at: between(r, 4, 57), w: between(r, 0.6, 1.8), s: between(r, 3, 8) }));
  return (t) => 0.7 + bumps.reduce((acc, b) => acc + b.w * Math.exp(-((t - b.at) ** 2) / (2 * b.s * b.s)), 0);
}
function drawMinute(r: Rng, f: (t: number) => number): number {
  for (let k = 0; k < 50; k++) {
    const t = between(r, 0.5, FULL_TIME + 0.49);
    if (r() * 3.5 < f(t)) return clamp(Math.round(t), 1, FULL_TIME);
  }
  return intBetween(r, 1, FULL_TIME);
}

// ---------------------------------------------------------------------------
// The generator
// ---------------------------------------------------------------------------

const POS_SHOT_W: Record<Position, number> = { ATT: 3, CAM: 2.4, CM: 1.7, DEF: 0.9 };
const POS_PASS_W: Record<Position, number> = { CM: 1.4, CAM: 1.25, DEF: 1.1, ATT: 0.85 };
const POS_TACKLE_W: Record<Position, number> = { DEF: 1.7, CM: 1.3, CAM: 0.8, ATT: 0.6 };
const HEAT_CENTRE: Record<Position, number> = { DEF: 11, CM: 19, CAM: 25, ATT: 31 };

const isOwnGoal = (e: GoalEvent) => e.kind === "own_goal" || (e.kind === "deflection" && (e.deflectionRuling ?? "own_goal") === "own_goal");
const positionOf = (id: string): Position => getPlayer(id)?.position ?? "CM";

interface SidePlan {
  total: number;
  onTarget: number;
  /** Simulated outcomes still to place. */
  sim: { saved: number; woodwork: number; off: number; blocked: number };
}

export interface GenerateOptions {
  /** Real match points per player (defaults to the default scoring rules). */
  points?: Record<string, number>;
}

export function generateMatchCentre(m: GenMatch, opts: GenerateOptions = {}): MatchCentreData {
  const draw = m.draw;
  const teams: Record<Side, string[]> = { A: [...(draw?.teamA ?? [])], B: [...(draw?.teamB ?? [])] };
  if (draw?.floater) teams[draw.floaterFirstHalf ?? "A"].push(draw.floater);
  const sideOf = new Map<string, Side>();
  for (const s of SIDES) for (const id of teams[s]) sideOf.set(id, s);
  // Anyone on the scorecard but missing from the sheet still gets a line.
  for (const e of m.events) {
    if (!isOwnGoal(e) && !sideOf.has(e.scorerId)) (sideOf.set(e.scorerId, e.side), teams[e.side].push(e.scorerId));
    if (e.assistId && !sideOf.has(e.assistId)) (sideOf.set(e.assistId, e.side), teams[e.side].push(e.assistId));
    if (isOwnGoal(e) && !sideOf.has(e.scorerId)) (sideOf.set(e.scorerId, other(e.side)), teams[other(e.side)].push(e.scorerId));
  }

  const detail = m.detail;
  const complete = !!detail?.shotLogComplete;
  const score = scoreline(m.events);
  const winner = winnerOf(m);
  const points = opts.points ?? Object.fromEntries([...scoreMatch(m).entries()].map(([id, l]) => [id, l.points]));

  // --- 1. Real goals, with minutes -----------------------------------------
  const mins = goalMinutes(m);
  const goals: McGoal[] = m.events.map((e, i) => ({
    eventId: e.id,
    side: e.side,
    minute: mins[i].minute,
    minuteSource: mins[i].source,
    scorerId: e.scorerId,
    assistId: e.assistId ?? null,
    ownGoal: isOwnGoal(e),
    kind: e.kind,
    style: e.style ?? null,
  }));
  const endMinute = Math.max(FULL_TIME, ...goals.map((g) => g.minute), ...(m.shots ?? []).map((s) => s.minute ?? 0));

  // --- 2. Keepers -----------------------------------------------------------
  const keepers: KeeperStint[] = [];
  const skippedGk = new Set((m.rotationMissed ?? []).filter((x) => x.reason === "gk").map((x) => x.playerId));
  for (const s of SIDES) {
    const r = stream(m.id, `keepers-${s}`);
    const pool = teams[s].filter((id) => !skippedGk.has(id));
    const eligible = shuffle(r, pool.length ? pool : teams[s]);
    if (!eligible.length) continue;
    const n = intBetween(r, 5, 6);
    const cuts = apportion(FULL_TIME, Array.from({ length: n }, () => between(r, 0.85, 1.15)));
    let at = 0;
    cuts.forEach((len, i) => {
      keepers.push({ side: s, playerId: eligible[i % eligible.length], from: at, to: i === n - 1 ? Math.max(endMinute, FULL_TIME) + 1 : at + len });
      at += len;
    });
  }
  const keeperAt = (s: Side, minute: number) => keepers.find((k) => k.side === s && minute - 0.5 >= k.from && minute - 0.5 < k.to)?.playerId ?? null;

  // --- 3. Fixed shots: scorecard goals and the live shot log ----------------
  const fixed: McShot[] = [];
  m.events.forEach((e, i) => {
    const og = isOwnGoal(e);
    fixed.push({
      id: `g-${e.id}`,
      side: e.side,
      minute: goals[i].minute,
      x: 0,
      y: 0,
      xg: 0,
      result: og ? "own_goal" : "goal",
      shooterId: e.scorerId,
      assistId: og ? null : e.assistId ?? null,
      keeperId: keeperAt(other(e.side), goals[i].minute),
      source: "scorecard",
      eventId: e.id,
      header: e.kind === "header" || e.style === "header",
      penalty: e.kind === "penalty",
    });
  });
  const logR = stream(m.id, "log-minutes");
  for (const s of m.shots ?? []) {
    if (s.outcome === "goal") continue; // goals come from the (possibly corrected) scorecard
    const minute = s.minute ?? intBetween(logR, 1, FULL_TIME);
    fixed.push({
      id: `l-${s.id}`,
      side: s.side,
      minute,
      x: 0,
      y: 0,
      xg: 0,
      result: s.outcome === "saved" ? "saved" : s.outcome === "on" ? "woodwork" : "off",
      shooterId: s.shooterId ?? null,
      assistId: null,
      keeperId: s.outcome === "saved" ? s.keeperId ?? keeperAt(other(s.side), minute) : null,
      source: "log",
    });
  }

  // --- 4. How many shots each side needs ------------------------------------
  const playerOverride = (id: string) => detail?.players?.[id];
  const plans = {} as Record<Side, SidePlan>;
  // Saves each side's keepers must make (from the other side's plan): computed per attacking side.
  for (const s of SIDES) {
    const r = stream(m.id, `plan-${s}`);
    const mine = fixed.filter((f) => f.side === s && f.result !== "own_goal");
    const G = mine.filter((f) => f.result === "goal").length;
    const fOn = mine.filter((f) => f.result === "woodwork").length;
    const fSaved = mine.filter((f) => f.result === "saved").length;
    const fOff = mine.filter((f) => f.result === "off").length;
    const ds = detail?.sides?.[s];
    const defSaves = detail?.sides?.[other(s)]?.saves;
    // Saves that the defending keepers must be credited with (player overrides).
    const keeperOverrideSaves = teams[other(s)].reduce((acc, id) => acc + (playerOverride(id)?.saves ?? 0), 0);
    const shooterOverrideShots = teams[s].reduce((acc, id) => {
      const want = playerOverride(id)?.shots;
      if (want == null) return acc;
      return acc + Math.max(0, want - mine.filter((f) => f.shooterId === id).length);
    }, 0);

    let total = ds?.shots ?? (complete ? mine.length : clamp(Math.round(24 + 1.6 * G + r() * 10), SIM_SHOTS.min, SIM_SHOTS.max));
    let saved: number;
    let woodwork = 0;
    let onTarget: number;
    if (complete && ds?.onTarget == null && defSaves == null) {
      onTarget = G + fOn + fSaved;
      saved = fSaved;
    } else {
      onTarget = ds?.onTarget ?? (defSaves != null ? G + fOn + defSaves : Math.round(total * between(r, 0.4, 0.55)));
      onTarget = Math.max(onTarget, G + fOn + fSaved, G + fOn + keeperOverrideSaves);
      saved = defSaves != null ? Math.max(defSaves, fSaved, keeperOverrideSaves) : onTarget - G - fOn;
      if (G + fOn + saved > onTarget) onTarget = G + fOn + saved;
      woodwork = onTarget - G - fOn - saved; // only when an admin's on-target and saves leave a gap
    }
    total = Math.max(total, onTarget + fOff, mine.length + shooterOverrideShots);
    const offTotal = total - onTarget;
    const simOff = Math.max(0, offTotal - fOff);
    const blocked = Math.round(simOff * between(r, 0.2, 0.35));
    plans[s] = { total, onTarget, sim: { saved: saved - fSaved, woodwork, off: simOff - blocked, blocked } };
  }

  // --- 5. Simulated shots: who, when ---------------------------------------
  const simBase: Omit<McShot, "x" | "y" | "xg">[] = [];
  for (const s of SIDES) {
    const r = stream(m.id, `sim-${s}`);
    const f = intensity(r);
    const outcomes: ShotResult[] = shuffle(r, [
      ...Array<ShotResult>(plans[s].sim.saved).fill("saved"),
      ...Array<ShotResult>(plans[s].sim.woodwork).fill("woodwork"),
      ...Array<ShotResult>(plans[s].sim.off).fill("off"),
      ...Array<ShotResult>(plans[s].sim.blocked).fill("blocked"),
    ]);
    // Shooters: first whatever an admin said a player had, then by position.
    const forced: string[] = [];
    for (const id of teams[s]) {
      const want = playerOverride(id)?.shots;
      if (want == null) continue;
      const have = fixed.filter((x) => x.side === s && x.shooterId === id && x.result !== "own_goal").length;
      for (let k = have; k < want; k++) forced.push(id);
    }
    const free = teams[s].filter((id) => playerOverride(id)?.shots == null);
    outcomes.forEach((result, i) => {
      const minute = drawMinute(r, f);
      const gk = keeperAt(s, minute);
      const candidates = free.filter((id) => id !== gk);
      const shooterId = i < forced.length ? forced[i] : candidates.length ? weighted(r, candidates, (id) => POS_SHOT_W[positionOf(id)]) : null;
      simBase.push({
        id: `s-${s}-${i}`,
        side: s,
        minute,
        result,
        shooterId,
        assistId: null,
        keeperId: result === "saved" ? keeperAt(other(s), minute) : null,
        source: "sim",
        header: r() < 0.08,
      });
    });
  }

  // --- 6. Saves credited to the right keepers ------------------------------
  for (const s of SIDES) {
    // Keepers of side s, facing the other side's shots.
    const wanted = teams[s].filter((id) => playerOverride(id)?.saves != null);
    if (!wanted.length) continue;
    const faced = simBase.filter((x) => x.side === other(s) && x.result === "saved").sort((a, b) => a.minute - b.minute);
    const loggedFor = (id: string) => fixed.filter((x) => x.side === other(s) && x.result === "saved" && x.keeperId === id).length;
    const taken = new Set<string>();
    for (const id of wanted) {
      let need = (playerOverride(id)!.saves ?? 0) - loggedFor(id);
      const own = faced.filter((x) => x.keeperId === id && !taken.has(x.id));
      for (const x of own) if (need > 0) (taken.add(x.id), need--);
      for (const x of faced) if (need > 0 && !taken.has(x.id) && !wanted.includes(x.keeperId ?? "")) (x.keeperId = id, taken.add(x.id), need--);
    }
    // Overridden keepers keep exactly what was entered; spare saves go to someone else in goal that night.
    const others = keepers.filter((k) => k.side === s && !wanted.includes(k.playerId)).map((k) => k.playerId);
    for (const x of faced) {
      if (taken.has(x.id) || !wanted.includes(x.keeperId ?? "")) continue;
      x.keeperId = others.length ? others[Math.floor(stream(m.id, `spare-${x.id}`)() * others.length)] : x.keeperId;
    }
  }

  // --- 7. Where from, and xG (re-rolled until the winner/xG story fits) ----
  const fixedEvents = new Map(m.events.map((e) => [e.id, e]));
  const wantLead = stream(m.id, "story")() < WINNER_LEADS_XG;
  let shots: McShot[] = [];
  for (let attempt = 0; attempt < 16; attempt++) {
    const r = stream(m.id, `xg-${attempt}`);
    const q: Record<Side, number> = { A: 1, B: 1 };
    if (winner) {
      const strong = wantLead ? winner : other(winner);
      q[strong] = between(r, 1.0, 1.3);
      q[other(strong)] = between(r, 0.75, 1.05);
    } else {
      q.A = between(r, 0.85, 1.15);
      q.B = between(r, 0.85, 1.15);
    }
    const place = (base: Omit<McShot, "x" | "y" | "xg">): McShot => {
      const e = base.eventId ? fixedEvents.get(base.eventId)! : null;
      if (base.result === "own_goal") {
        return { ...base, x: round(between(r, 36.5, 39.6)), y: round(between(r, 7, 13)), xg: 0 };
      }
      const { x, y } = placeShot(r, e, base.result, q[base.side]);
      return { ...base, x, y, xg: xgAt(x, y, { header: base.header, penalty: base.penalty }) };
    };
    shots = [...fixed.map(place), ...simBase.map(place)].sort((a, b) => a.minute - b.minute || a.id.localeCompare(b.id));
    if (!winner) break;
    const xg = sumXg(shots);
    if (xg[winner] > xg[other(winner)] === wantLead) break;
  }

  // --- 8. Side numbers ---------------------------------------------------------
  const sr = stream(m.id, "sides");
  const xg = sumXg(shots);
  const count = (s: Side, pred: (x: McShot) => boolean) => shots.filter((x) => x.side === s && pred(x)).length;
  const shotsOf = (s: Side) => count(s, (x) => x.result !== "own_goal");
  let possA = detail?.sides?.A?.possession ?? (detail?.sides?.B?.possession != null ? 100 - detail.sides.B.possession : null);
  if (possA == null) possA = Math.round(clamp(50 + (shotsOf("A") - shotsOf("B")) * 0.7 + gauss(sr) * 4, 34, 66));
  const possession: Record<Side, number> = { A: possA, B: 100 - possA };
  const sides = {} as Record<Side, McSide>;
  for (const s of SIDES) {
    const ds = detail?.sides?.[s];
    sides[s] = {
      shots: shotsOf(s),
      onTarget: count(s, (x) => x.result === "goal" || x.result === "saved" || x.result === "woodwork"),
      goals: score[s],
      xg: round(xg[s], 2),
      possession: possession[s],
      passes: ds?.passes ?? Math.round(possession[s] * between(sr, 3.0, 4.2)),
      passAccuracy: Math.round(clamp(62 + possession[s] * 0.3 + gauss(sr) * 3, 60, 88)),
      tackles: ds?.tackles ?? Math.round(clamp(22 - (possession[s] - 50) * 0.3 + gauss(sr) * 4, 12, 34)),
      saves: shots.filter((x) => x.side === other(s) && x.result === "saved").length,
    };
  }

  // --- 9. Players --------------------------------------------------------------
  const real: MatchCentreData["real"] = { sides: { A: {}, B: {} }, players: {} };
  for (const s of SIDES) {
    const ds = detail?.sides?.[s];
    const flag = real.sides[s];
    if (ds?.shots != null || complete) flag.shots = true;
    if (ds?.onTarget != null || complete) flag.onTarget = true;
    flag.goals = true;
    if (ds?.possession != null || detail?.sides?.[other(s)]?.possession != null) flag.possession = true;
    if (ds?.passes != null) flag.passes = true;
    if (ds?.tackles != null) flag.tackles = true;
    if (ds?.saves != null || complete) flag.saves = true;
  }
  const players: McPlayer[] = [];
  for (const s of SIDES) {
    const r = stream(m.id, `players-${s}`);
    const ids = teams[s];
    const keeperMins = (id: string) =>
      keepers.filter((k) => k.side === s && k.playerId === id).reduce((acc, k) => acc + Math.max(0, Math.min(k.to, FULL_TIME) - k.from), 0);
    const passW = ids.map((id) => POS_PASS_W[positionOf(id)] * (1 - (keeperMins(id) / FULL_TIME) * 0.6) * between(r, 0.75, 1.25));
    const tackleW = ids.map((id) => POS_TACKLE_W[positionOf(id)] * between(r, 0.7, 1.3));
    const passes = apportion(sides[s].passes, passW);
    const tackles = apportion(sides[s].tackles, tackleW);
    const won = winner === s ? 1 : winner ? -1 : 0;
    ids.forEach((id, i) => {
      const mine = shots.filter((x) => x.side === s && x.shooterId === id && x.result !== "own_goal");
      const onT = mine.filter((x) => x.result === "goal" || x.result === "saved" || x.result === "woodwork").length;
      const pxg = mine.reduce((a, x) => a + x.xg, 0);
      const g = m.events.filter((e) => e.scorerId === id && !isOwnGoal(e)).length;
      const a = m.events.filter((e) => e.assistId === id && !isOwnGoal(e)).length;
      const og = m.events.filter((e) => e.scorerId === id && isOwnGoal(e)).length;
      const saves = shots.filter((x) => x.side === other(s) && x.result === "saved" && x.keeperId === id).length;
      const conceded = shots.filter((x) => x.side === other(s) && (x.result === "goal" || x.result === "own_goal") && x.keeperId === id).length;
      const km = keeperMins(id);
      const pos = positionOf(id);
      const rp = points[id] ?? 0;
      const rating =
        6.0 +
        // Real points count most, with diminishing returns (a 30-point night isn't 3× a 10-point one).
        (rp >= 0 ? 2.4 * (1 - Math.exp(-rp / 12)) : 0.15 * rp) +
        0.6 * pxg +
        0.05 * onT -
        0.03 * (mine.length - onT) +
        0.006 * passes[i] +
        0.05 * tackles[i] +
        0.12 * saves -
        0.05 * conceded +
        0.2 * won +
        gauss(r) * 0.25;
      players.push({
        playerId: id,
        side: s,
        position: pos,
        rating: rating,
        motm: m.motm?.[s] === id,
        goals: g,
        assists: a,
        ownGoals: og,
        realPoints: rp,
        shots: mine.length,
        onTarget: onT,
        xg: round(pxg, 2),
        passes: passes[i],
        tackles: tackles[i],
        saves,
        keeperMinutes: km,
        radar: radarFor({ goals: g, assists: a, onTarget: onT, xg: pxg, passes: passes[i], tackles: tackles[i], shots: mine.length, saves, km, conceded, pos }),
        heat: heatFor(r, pos, mine, km),
      });
      const po = playerOverride(id);
      if (po?.shots != null || (complete && (m.shots ?? []).filter((x) => x.side === s).every((x) => x.shooterId))) real.players[id] = { ...real.players[id], shots: true };
      if (po?.saves != null) real.players[id] = { ...real.players[id], saves: true };
    });
    // Ratings: 1–10 with one decimal; the MOTM tops their side.
    const side = players.filter((p) => p.side === s);
    for (const p of side) p.rating = round(clamp(p.rating, 3, p.motm ? 10 : 9.9), 1);
    const motm = side.find((p) => p.motm);
    if (motm) {
      const best = Math.max(...side.filter((p) => p !== motm).map((p) => p.rating), 0);
      if (motm.rating <= best) motm.rating = round(Math.min(10, best + 0.1 + Math.floor(r() * 3) / 10), 1);
    }
  }

  return {
    matchId: m.id,
    genVersion: GEN_VERSION,
    score,
    winner,
    endMinute,
    goals,
    shots,
    sides,
    keepers,
    players,
    momentum: momentumOf(shots, endMinute),
    real,
  };
}

function sumXg(shots: readonly McShot[]): Record<Side, number> {
  const out: Record<Side, number> = { A: 0, B: 0 };
  for (const x of shots) out[x.side] += x.xg;
  return out;
}

function radarFor(p: { goals: number; assists: number; onTarget: number; xg: number; passes: number; tackles: number; shots: number; saves: number; km: number; conceded: number; pos: Position }): Radar {
  const c = (v: number) => Math.round(clamp(v, 5, 99));
  return {
    shooting: c(18 + p.goals * 13 + p.onTarget * 4 + p.xg * 22),
    passing: c(22 + p.passes * 1.3 + p.assists * 11),
    defending: c(14 + p.tackles * 8 + (p.pos === "DEF" ? 10 : 0)),
    workRate: c(28 + (p.passes + p.tackles * 2 + p.shots * 2) * 0.75),
    keeping: p.km > 0 ? c(25 + p.saves * 7 + p.km * 0.6 - p.conceded * 3) : 0,
  };
}

function heatFor(r: Rng, pos: Position, mine: readonly McShot[], keeperMinutes: number): number[] {
  const blobs: { x: number; y: number; w: number; sx: number; sy: number }[] = [
    { x: HEAT_CENTRE[pos] + gauss(r) * 2, y: between(r, 5, 15), w: 1, sx: 7, sy: 5 },
    { x: HEAT_CENTRE[pos] + between(r, -6, 6), y: between(r, 3, 17), w: 0.5, sx: 5, sy: 4 },
    ...mine.map((x) => ({ x: x.x, y: x.y, w: 0.35, sx: 3, sy: 3 })),
  ];
  if (keeperMinutes > 0) blobs.push({ x: 2, y: 10, w: keeperMinutes / 15, sx: 3, sy: 4 });
  const cw = PITCH.length / HEAT_COLS;
  const ch = PITCH.width / HEAT_ROWS;
  const grid: number[] = [];
  for (let row = 0; row < HEAT_ROWS; row++)
    for (let col = 0; col < HEAT_COLS; col++) {
      const cx = (col + 0.5) * cw;
      const cy = (row + 0.5) * ch;
      grid.push(blobs.reduce((acc, b) => acc + b.w * Math.exp(-((cx - b.x) ** 2) / (2 * b.sx ** 2) - ((cy - b.y) ** 2) / (2 * b.sy ** 2)), 0));
    }
  const max = Math.max(...grid, 1e-9);
  return grid.map((v) => round(v / max, 2));
}

/** Sofascore-style attacking pressure per minute, −1..1 (White positive). */
export function momentumOf(shots: readonly McShot[], endMinute: number = FULL_TIME): number[] {
  const pressure = (side: Side, t: number) =>
    shots
      .filter((x) => x.side === side)
      .reduce((acc, x) => acc + (0.4 + x.xg * 3 + (x.result === "goal" ? 1.2 : 0)) * Math.exp(-((t - x.minute) ** 2) / (2 * 2.2 ** 2)), 0);
  const raw = Array.from({ length: endMinute }, (_, i) => {
    const a = pressure("A", i + 1);
    const b = pressure("B", i + 1);
    return (a - b) / (Math.max(a, b) + 0.8);
  });
  const max = Math.max(...raw.map(Math.abs), 1e-9);
  return raw.map((v) => round(v / max, 3));
}
