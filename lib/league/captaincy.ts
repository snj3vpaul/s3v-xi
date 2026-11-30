import { getPlayer, playerName } from "@/config/club";
import { gwOf } from "./gameweeks";
import { nextDeadlineMatch } from "./ledger";
import type { LeagueState } from "./types";

/**
 * Live selection for the gameweek being picked right now, FPL-style
 * ("selected by"): every manager's latest saved seven counts, so the numbers
 * move the moment anyone saves a change. Removed sevens don't count.
 *
 * The home page's breaking-news strip and the picker's % both read this, so
 * they always agree.
 */
export interface LiveSelection {
  /** The open gameweek (next deadline), or null between seasons. */
  gw: number | null;
  /** Managers with a seven right now. */
  teams: number;
  selected: Record<string, number>;
  captained: Record<string, number>;
}

export function liveSelection(state: LeagueState, now = new Date()): LiveSelection {
  const selected: Record<string, number> = {};
  const captained: Record<string, number> = {};
  let teams = 0;
  for (const u of state.users) {
    const last = u.squadHistory.at(-1);
    if (!last?.picks.length) continue;
    teams++;
    for (const id of new Set(last.picks)) selected[id] = (selected[id] ?? 0) + 1;
    if (last.captain && getPlayer(last.captain)) captained[last.captain] = (captained[last.captain] ?? 0) + 1;
  }
  const open = nextDeadlineMatch(state, now);
  return { gw: open ? gwOf(state.matchDays, open.id) : null, teams, selected, captained };
}

/** Share of current sevens (0..1) that include each player. */
export function liveOwnership(live: LiveSelection): Record<string, number> {
  const out: Record<string, number> = {};
  if (!live.teams) return out;
  for (const [id, n] of Object.entries(live.selected)) out[id] = n / live.teams;
  return out;
}

/** Highest count; ties go to the other count, then the name. */
function top(primary: Record<string, number>, secondary: Record<string, number>): string | null {
  const ids = Object.keys(primary).filter((id) => getPlayer(id) && primary[id] > 0);
  if (!ids.length) return null;
  return ids.sort((a, b) => primary[b] - primary[a] || (secondary[b] ?? 0) - (secondary[a] ?? 0) || playerName(a).localeCompare(playerName(b)))[0];
}

export interface CaptaincyNews {
  gw: number | null;
  /** The gameweek's most-selected player (the headline). */
  playerId: string;
  /** Managers with a seven right now. */
  teams: number;
  /** How many of those sevens include the headline player. */
  selectedBy: number;
  /** How many of those sevens have the headline player as captain. */
  captainedBy: number;
  /** The gameweek's most-captained player (may be the same player). */
  topCaptain: { playerId: string; count: number } | null;
  /** Armbands the headline player has worn across played match days this season. */
  seasonArmbands: number;
  /** The five most-selected players right now. */
  board: { playerId: string; selectedBy: number }[];
}

/** The stat line behind the home page's breaking-news strip, live for the open gameweek. */
export function captaincyNews(state: LeagueState, now = new Date()): CaptaincyNews | null {
  const live = liveSelection(state, now);
  const playerId = top(live.selected, live.captained);
  if (!playerId) return null;
  const capId = top(live.captained, live.selected);
  let seasonArmbands = 0;
  for (const m of state.matchDays) {
    if (m.status !== "played") continue;
    for (const s of m.selections) if (s.captain === playerId) seasonArmbands++;
  }
  const board = Object.keys(live.selected)
    .filter((id) => getPlayer(id))
    .sort((a, b) => live.selected[b] - live.selected[a] || (live.captained[b] ?? 0) - (live.captained[a] ?? 0) || playerName(a).localeCompare(playerName(b)))
    .slice(0, 5)
    .map((id) => ({ playerId: id, selectedBy: live.selected[id] }));
  return {
    gw: live.gw,
    playerId,
    teams: live.teams,
    selectedBy: live.selected[playerId] ?? 0,
    captainedBy: live.captained[playerId] ?? 0,
    topCaptain: capId ? { playerId: capId, count: live.captained[capId] } : null,
    seasonArmbands,
    board,
  };
}
