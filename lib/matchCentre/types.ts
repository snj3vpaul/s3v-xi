import type { Position } from "@/config/club";
import type { GoalKind, GoalStyle, Side } from "@/lib/league/types";

/**
 * Indoor pitch, in metres. Shots are stored "attacking right": x runs from the
 * shooter's own goal line (0) to the goal they attack (40). The UI mirrors Red.
 */
export const PITCH = { length: 40, width: 20, goalWidth: 3, boxDepth: 6 } as const;

/** Full time for an indoor match (minutes past this are stoppage). */
export const FULL_TIME = 60;

export type ShotResult = "goal" | "saved" | "woodwork" | "off" | "blocked" | "own_goal";

/** Where a shot came from: the scorecard, the live shot log, or the simulator. */
export type ShotSource = "scorecard" | "log" | "sim";

export interface McShot {
  id: string;
  /** The side the shot (or own goal) counts for. */
  side: Side;
  minute: number;
  x: number;
  y: number;
  /** 0 for own goals. */
  xg: number;
  result: ShotResult;
  shooterId: string | null;
  assistId: string | null;
  /** Keeper who faced it (saves and goals). */
  keeperId: string | null;
  source: ShotSource;
  /** Scorecard goal this shot is. */
  eventId?: string;
  header?: boolean;
  penalty?: boolean;
}

export interface McGoal {
  eventId: string;
  side: Side;
  minute: number;
  /** "scorecard": recorded with the goal; "detail": added later by an admin; "sim": generated. */
  minuteSource: "scorecard" | "detail" | "sim";
  scorerId: string;
  assistId: string | null;
  ownGoal: boolean;
  kind: GoalKind;
  style: GoalStyle | null;
}

export interface McSide {
  shots: number;
  onTarget: number;
  /** Real: scoreboard goals (own goals included). */
  goals: number;
  xg: number;
  possession: number;
  passes: number;
  passAccuracy: number;
  tackles: number;
  /** Saves made by this side's keepers. */
  saves: number;
}

export type SideField = keyof McSide;

export interface KeeperStint {
  side: Side;
  playerId: string;
  /** Minutes [from, to). */
  from: number;
  to: number;
}

export interface Radar {
  shooting: number;
  passing: number;
  defending: number;
  workRate: number;
  keeping: number;
}

export interface McPlayer {
  playerId: string;
  side: Side;
  position: Position;
  /** 1–10, one decimal. Simulated. */
  rating: number;
  motm: boolean;
  /** Real (scorecard). */
  goals: number;
  assists: number;
  ownGoals: number;
  realPoints: number;
  /** Simulated unless marked real in `real.players`. */
  shots: number;
  onTarget: number;
  xg: number;
  passes: number;
  tackles: number;
  saves: number;
  keeperMinutes: number;
  radar: Radar;
  /** 8 × 4 grid (row-major, x along the pitch, attacking right), 0–1. */
  heat: number[];
}

export const HEAT_COLS = 8;
export const HEAT_ROWS = 4;

export interface MatchCentreData {
  matchId: string;
  genVersion: number;
  score: Record<Side, number>;
  winner: Side | null;
  /** Last minute shown on time axes (60, or later if a goal went in in stoppage). */
  endMinute: number;
  goals: McGoal[];
  shots: McShot[];
  sides: Record<Side, McSide>;
  keepers: KeeperStint[];
  players: McPlayer[];
  /** One value per minute (index 0 = minute 1), −1..1; positive = White on top. */
  momentum: number[];
  /** Which numbers are real. Anything not flagged here is simulated. */
  real: {
    sides: Record<Side, Partial<Record<SideField, true>>>;
    players: Record<string, Partial<Record<"shots" | "saves", true>>>;
  };
}
