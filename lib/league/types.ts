/**
 * RSFC League data model.
 *
 * The whole league is one JSON document (`LeagueState`). That is deliberate:
 * a friends' league of ~21 players and one match a week produces a few hundred
 * KB over many seasons, so one document in a KV store is simpler and safer
 * than a database. Every standings figure is DERIVED from match scorecards at
 * read time — nothing computed is ever stored — so editing an old match
 * automatically recalculates everything downstream.
 */

/** Which drawn team a goal is credited to on the match scoreboard. */
export type Side = "A" | "B";

/**
 * How the goal happened. Drives point rules (see lib/scoring/rules.ts).
 *  - open_play   normal goal; assist optional
 *  - header      header (e.g. from a cross); same points as open_play
 *  - penalty     +5; NO assist unless the admin explicitly records one
 *  - free_kick   direct free kick; +5; assists are never credited
 *  - own_goal    −2 to the player who put it in their own net; no assists
 *  - deflection  shot deflected in off an opponent; admin rules it own_goal or goal
 */
export type GoalKind = "open_play" | "header" | "penalty" | "free_kick" | "own_goal" | "deflection";

export type DeflectionRuling = "own_goal" | "goal";

/** How the goal went in. Descriptive only: never changes points. */
export type GoalStyle =
  | "tap_in"
  | "inside_box"
  | "outside_d"
  | "header"
  | "volley"
  | "chip"
  | "solo"
  | "rebound"
  | "corner"
  | "counter";

/** How the assist was made. Descriptive only: never changes points. */
export type AssistStyle =
  | "through_ball"
  | "cross"
  | "cutback"
  | "short_pass"
  | "long_ball"
  | "header"
  | "corner"
  | "throw_in"
  | "backheel"
  | "rebound";

export interface GoalEvent {
  id: string;
  /** Team credited on the scoreboard (for own goals: the team that BENEFITS). */
  side: Side;
  kind: GoalKind;
  /**
   * open_play/header/penalty/free_kick: the goal scorer.
   * own_goal: the player who put the ball in their own net.
   * deflection: the player who took the shot.
   */
  scorerId: string;
  assistId?: string | null;
  /** Pre-assist (the pass before the assist). Only scores when the rule is enabled. */
  secondAssistId?: string | null;
  /** deflection only: the opponent the shot deflected off. */
  deflectedById?: string | null;
  /** deflection only: the admin's ruling. Stored on the event so later setting changes never rewrite history. */
  deflectionRuling?: DeflectionRuling;
  minute?: number | null;
  /** Optional: what sort of goal it was (tap-in, outside the D…). No points effect. */
  style?: GoalStyle | null;
  /** Optional: how the assist was made (through ball, cross…). No points effect. */
  assistStyle?: AssistStyle | null;
  note?: string;
}

/**
 * What happened to a shot. Logged live by the scorekeeper.
 * - "goal": a goal, with the minute. It pre-fills the full-time scorecard;
 *   points come only from the published scorecard.
 * - "off": a shot that missed the target (wide, over, blocked).
 * - "on": an attempt on goal: on target, but not a goal and not a keeper save
 *   (off the post or bar, cleared off the line).
 * - "saved": stopped by the goalkeeper.
 */
export type ShotOutcome = "goal" | "off" | "on" | "saved";

/** One shot or save, tapped in during the match. No points effect; feeds the stats. */
export interface ShotEvent {
  id: string;
  /** The side that took the shot. */
  side: Side;
  outcome: ShotOutcome;
  /** Who took it, if the scorekeeper remembers. */
  shooterId?: string | null;
  /** "saved" only: who made the save (from the other side), if known. */
  keeperId?: string | null;
  /** "goal" only: who set it up, if known. */
  assistId?: string | null;
  /** Match minute from the clock when it was logged (null if logged outside the game). */
  minute?: number | null;
  at: string;
}

export interface DrawConstraints {
  /** Deal drop-ins alternately so they split as evenly as possible. */
  splitDropIns: boolean;
  /** Reject a draw identical to the previous match's teams (same attendees only). */
  avoidRepeat: boolean;
  /** Pairs that must land on the same team. */
  keepTogether: [string, string][];
  /** Pairs that must land on opposite teams. */
  keepApart: [string, string][];
  /** Cap on players on the pitch per side; extras become rolling subs. */
  maxPerSide: number;
}

export interface DrawResult {
  /**
   * How the teams were made. "manual" = the team sheet the admin entered
   * (captains pick sides over WhatsApp); seed/attempt/constraints are then
   * unused. "sha256-ctr-fisher-yates-v1" = the old random draw (legacy data).
   */
  algorithm: "sha256-ctr-fisher-yates-v1" | "manual";
  /** 256-bit hex seed from crypto.randomBytes. Publish it; anyone can re-run the draw. */
  seed: string;
  /** Which attempt (0-based) under this seed satisfied the constraints. */
  attempt: number;
  constraints: DrawConstraints;
  /** Attendee ids exactly as passed to the draw (sorted), so verification is reproducible. */
  attendees: string[];
  /** Previous-match floater counts used to pick the floater (recorded for audit). */
  floaterCounts: Record<string, number>;
  /** Previous match teams used for the avoid-repeat check (recorded for audit). */
  previousTeams: { A: string[]; B: string[] } | null;
  teamA: string[];
  teamB: string[];
  /** Odd headcount: this player swaps sides at half-time (plays first half for `floaterFirstHalf`). */
  floater: string | null;
  floaterFirstHalf: Side | null;
  /** On-pitch players per side, e.g. 8 for "8v8". */
  perSide: number;
  /** Rolling subs per side (players beyond perSide on each team). */
  rollingSubs: number;
  drawnAt: string;
}

/** "drawn" = teams are set (team sheet entered); the name is kept for stored data. */
export type MatchStatus = "open" | "drawn" | "played";

/**
 * Scoring rule set. 1 = original (+5/+3, deflections, second assist). 2 = simplified (+3/+2, MOTM, fair play).
 * 3 = v2 plus the defensive bonus for defenders and CMs (positive only).
 */
export type RulesVersion = 1 | 2 | 3;

/** Pick 7 chips: one per match day, a limited number per season (see CHIPS in config/club.ts). */
export type Chip = "triple_captain" | "bench_boost";

/** A chip a user has played for one match day. Cancelling before the deadline removes it. */
export interface ChipPlay {
  chip: Chip;
  matchId: string;
  at: string;
}

/** A player flagged as not available for one match day (shown on the Pick 7 picker). */
export interface Unavailability {
  playerId: string;
  /** "self" = the player's own linked account; "admin" = set by an admin. */
  by: "self" | "admin";
  at: string;
  note?: string;
}

export type AbsenceReason = "travel" | "injury" | "personal";

/**
 * A player away for a stretch of dates (travelling, injured…), set by an admin.
 * Covers every match day whose date falls in [from, until]; until = null means
 * "until further notice". Informational: it tells managers who to take out
 * (and who's back to pick); it doesn't change scoring.
 */
export interface Absence {
  id: string;
  playerId: string;
  reason: AbsenceReason;
  /** Club-local dates, YYYY-MM-DD, inclusive. */
  from: string;
  until: string | null;
  note?: string;
  at: string;
}

/** One saved version of a user's standing seven. */
export interface SquadEntry {
  picks: string[];
  at: string;
  /** One of `picks`: their points count double (triple with the Triple Captain chip). */
  captain?: string | null;
  /** One of `picks`, not the captain: takes the armband if the captain doesn't play. */
  viceCaptain?: string | null;
  /** One pickable player outside the seven: comes on for a starter who doesn't play. */
  bench?: string | null;
}

/** Why a player lost their fair-play point. Each is a yes/no thing someone saw happen. */
export type FairPlayBreach = "foul" | "card" | "dissent" | "dangerous";

/** Which rotation duty a player skipped. */
export type RotationLapse = "gk" | "sub";

export interface RotationMiss {
  playerId: string;
  reason: RotationLapse;
}

export interface FairPlayLoss {
  playerId: string;
  reason: FairPlayBreach;
}

/**
 * A selector's seven for one match day. Snapshotted from the user's standing
 * team (as it stood at the deadline) when the teams are drawn.
 * `selectorId` is a user id (legacy v1 data may hold a roster player id).
 */
export interface Selection {
  selectorId: string;
  picks: string[];
  /** One of `picks`: their points count double. Missing on older sevens (no captain, no doubling). */
  captain?: string | null;
  /** One of `picks`: gets the armband if the captain doesn't play. */
  viceCaptain?: string | null;
  /** Bench player: scores in place of a starter who didn't play (or always, with Bench Boost). */
  bench?: string | null;
  /** Chip played for this match day. */
  chip?: Chip | null;
  submittedAt: string;
}

/** A league account. Anyone with an account can play Pick 7. */
export interface User {
  id: string;
  /** Lower-cased. */
  email: string;
  name: string;
  /** "scrypt$<salt hex>$<hash hex>" — never sent to the browser. */
  passwordHash: string;
  /** Roster player this account belongs to (optional; one account per player). */
  playerId: string | null;
  emailReminders: boolean;
  /** Bumped on password change/reset to sign out every existing session. */
  sessionVersion: number;
  createdAt: string;
  /**
   * Every change to the standing seven, oldest first. A match day uses the
   * latest entry saved before its deadline, so changes made after a deadline
   * count from the next week — exactly like FPL. An entry with no picks means
   * the user removed their seven ("no pick" from then on).
   */
  squadHistory: SquadEntry[];
  /** Chips played, one per match day. Cancelled chips are removed (the audit log keeps them). */
  chips?: ChipPlay[];
}

export interface ReminderLog {
  userId: string;
  slot: string;
  at: string;
}

export interface MatchDay {
  id: string;
  /** ISO date (YYYY-MM-DD), in the club's time zone. */
  date: string;
  /** Kick-off instant (UTC ISO). Also the Pick 7 deadline. */
  kickoffAt: string;
  /** Set when generated from the weekly series in config/schedule.ts. */
  seriesId?: string;
  /** Reminder emails already sent for this match day (prevents duplicates). */
  reminders?: ReminderLog[];
  label?: string;
  status: MatchStatus;
  attendees: string[];
  draw: DrawResult | null;
  /** Goal-by-goal scorecard. Empty array + status "played" = a 0–0. */
  events: GoalEvent[];
  /** Snapshotted from users' standing teams when the teams are drawn. */
  selections: Selection[];
  createdAt: string;
  /** First time a scorecard was saved. Starts the correction window. */
  scorecardAt: string | null;
  /** Bumped on every scorecard correction. */
  scorecardVersion: number;
  /** Pins the scoring rules. Unset: v2 for match days on/after RULES_V2_FROM, else v1. */
  rulesVersion?: RulesVersion;
  /** v2: Man of the Match for each team (+4). */
  motm?: Record<Side, string | null>;
  /** v2: everyone who played keeps +1 fair play unless listed here. */
  fairPlayLost?: FairPlayLoss[];
  /** v2: players who skipped a GK or sub stint (−2 each). */
  rotationMissed?: RotationMiss[];
  /** v2: the scorekeeper confirmed they checked rotation (required to publish). */
  rotationChecked?: boolean;
  /** v2: abandoned / no result — no win bonus, everything else counts. */
  noResult?: boolean;
  /** Players flagged as not available this week (shown on the picker; doesn't change scoring). */
  unavailable?: Unavailability[];
  /** Shots, attempts on goal and saves, tapped in live. No points effect. */
  shots?: ShotEvent[];
  /** The real kick-off, when an admin restarted the clock. Unset: the clock runs from `kickoffAt`. */
  clockStartedAt?: string | null;
  /**
   * Optional real stats an admin typed in after the match (Match Centre).
   * Each value entered replaces the simulated one for that field only.
   * Never touches the scorecard, MOTM, team sheet or conduct.
   */
  detail?: MatchDetail;
}

/** Real per-side numbers an admin may enter. Missing = simulated. */
export interface DetailSideStats {
  shots?: number;
  onTarget?: number;
  /** Possession, 0–100 (the other side gets the rest). */
  possession?: number;
  passes?: number;
  tackles?: number;
  /** Saves made by this side's keepers. */
  saves?: number;
}

/** Real per-player numbers an admin may enter. Missing = simulated. */
export interface DetailPlayerStats {
  shots?: number;
  saves?: number;
}

export interface MatchDetail {
  sides?: Partial<Record<Side, DetailSideStats>>;
  players?: Record<string, DetailPlayerStats>;
  /** Minutes for scorecard goals that were saved without one, by goal event id. */
  goalMinutes?: Record<string, number>;
  /** The live shot log caught every shot, so its totals are the real totals. */
  shotLogComplete?: boolean;
  updatedAt: string;
}

export interface LeagueSettings {
  /** Default ruling pre-filled on new deflection entries. */
  deflectionDefault: DeflectionRuling;
  secondAssistEnabled: boolean;
  /** Hide drop-ins from season awards (they stay on leaderboards with a badge). */
  excludeDropInsFromAwards: boolean;
  /** Days after a scorecard is first saved during which it may be corrected. */
  correctionWindowDays: number;
  defaultConstraints: DrawConstraints;
}

export type AuditAction =
  | "matchday.create"
  | "matchday.delete"
  | "matchday.attendance"
  | "draw.create"
  | "draw.reset"
  | "teams.set"
  | "selection.submit"
  | "squad.update"
  | "squad.clear"
  | "chip.play"
  | "chip.cancel"
  | "availability.set"
  | "absence.set"
  | "absence.delete"
  | "fixtures.create"
  | "user.signup"
  | "user.update"
  | "user.reset"
  | "user.delete"
  | "reminders.sent"
  | "scorecard.create"
  | "scorecard.correct"
  | "scorecard.tags"
  | "shots.remove"
  | "clock.set"
  | "detail.set"
  | "settings.update";

export interface AuditEntry {
  id: string;
  at: string;
  actor: "admin" | "system" | `player:${string}` | `user:${string}`;
  action: AuditAction;
  matchId?: string;
  /** Free-text reason; required for scorecard corrections. */
  reason?: string;
  /** Full prior value (never discarded) and the new value. */
  before?: unknown;
  after?: unknown;
}

export interface LeagueState {
  schemaVersion: 2;
  /** Optimistic-concurrency counter, bumped on every write. */
  version: number;
  settings: LeagueSettings;
  matchDays: MatchDay[];
  audit: AuditEntry[];
  users: User[];
  /** Series ids whose fixtures have been generated (so deleted weeks stay deleted). */
  seriesCreated: string[];
  /** True when this state was produced by `npm run seed:demo`. */
  demo?: boolean;
  /** Players away over a date range (travelling, injured…). */
  absences?: Absence[];
}
