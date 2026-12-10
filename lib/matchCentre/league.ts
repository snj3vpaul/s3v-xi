/**
 * Match Centre views built only from REAL league data: previews, the fantasy
 * lens, season cards and season series. (Simulated numbers come from
 * generate.ts and are only mixed in where a card says so: Iron Keeper and the
 * comparison tool's rating/shots rows.)
 */
import { getPlayer, playerName, type Position } from "@/config/club";
import { DEFAULT_RULES, matchItems, playedMatches, scoreline, scoreMatch, type ContributionKind, type ScoringRules } from "@/lib/scoring/rules";
import type { MatchDay, Selection, Side } from "@/lib/league/types";
import { generateMatchCentre } from "./generate";

export type FormResult = "W" | "D" | "L";

const realMatches = (matchDays: readonly MatchDay[]) => playedMatches([...matchDays]).filter((m) => !m.noResult && m.draw);

/** Which side a player was on (floaters count for the side they started on). */
export function sideIn(m: Pick<MatchDay, "draw">, id: string): Side | null {
  if (!m.draw) return null;
  if (m.draw.teamA.includes(id)) return "A";
  if (m.draw.teamB.includes(id)) return "B";
  if (m.draw.floater === id) return m.draw.floaterFirstHalf ?? null;
  return null;
}

export function resultFor(m: Pick<MatchDay, "draw" | "events" | "noResult">, id: string): FormResult | null {
  const side = sideIn(m, id);
  if (!side || m.noResult) return null;
  const s = scoreline(m.events);
  const mine = s[side];
  const theirs = s[side === "A" ? "B" : "A"];
  return mine > theirs ? "W" : mine < theirs ? "L" : "D";
}

/** Matches played before a kick-off (or all), oldest first. */
function before(matchDays: readonly MatchDay[], kickoffAt?: string, inclusive = false): MatchDay[] {
  return realMatches(matchDays).filter((m) => !kickoffAt || (inclusive ? m.kickoffAt <= kickoffAt : m.kickoffAt < kickoffAt));
}

/** Transfermarkt-style form strip: the last five games the player played, oldest → newest. */
export function formStrip(matchDays: readonly MatchDay[], id: string, kickoffAt?: string, inclusive = true): { matchId: string; date: string; result: FormResult }[] {
  return before(matchDays, kickoffAt, inclusive)
    .map((m) => ({ matchId: m.id, date: m.date, result: resultFor(m, id) }))
    .filter((x): x is { matchId: string; date: string; result: FormResult } => !!x.result)
    .slice(-5);
}

// ---------------------------------------------------------------------------
// Head to head
// ---------------------------------------------------------------------------

export interface HeadToHead {
  played: number;
  whiteWins: number;
  redWins: number;
  draws: number;
  whiteGoals: number;
  redGoals: number;
  /** Most recent first. */
  recent: { matchId: string; date: string; score: Record<Side, number> }[];
}

export function headToHeadRecord(matchDays: readonly MatchDay[], kickoffAt?: string, inclusive = true): HeadToHead {
  const out: HeadToHead = { played: 0, whiteWins: 0, redWins: 0, draws: 0, whiteGoals: 0, redGoals: 0, recent: [] };
  for (const m of before(matchDays, kickoffAt, inclusive)) {
    const s = scoreline(m.events);
    out.played++;
    out.whiteGoals += s.A;
    out.redGoals += s.B;
    if (s.A > s.B) out.whiteWins++;
    else if (s.B > s.A) out.redWins++;
    else out.draws++;
    out.recent.unshift({ matchId: m.id, date: m.date, score: s });
  }
  out.recent = out.recent.slice(0, 5);
  return out;
}

// ---------------------------------------------------------------------------
// Preview (future matches)
// ---------------------------------------------------------------------------

export interface PreviewPlayer {
  playerId: string;
  side: Side | null;
  position: Position | null;
  form: FormResult[];
  /** Real points over their last five games. */
  formPoints: number;
  apps: number;
  goals: number;
  assists: number;
  /** Share of current Pick 7 teams (0..1). */
  selectedBy: number;
  captainedBy: number;
}

export interface MatchPreview {
  teams: Record<Side, string[]> | null;
  h2h: HeadToHead;
  players: PreviewPlayer[];
  /** Sum of the line-up's last-five points, per side. */
  sideForm: Record<Side, number>;
  pick7Teams: number;
}

export function matchPreview(
  matchDays: readonly MatchDay[],
  m: Pick<MatchDay, "draw" | "kickoffAt" | "attendees">,
  live: { teams: number; selected: Record<string, number>; captained: Record<string, number> },
  rules: ScoringRules = DEFAULT_RULES,
): MatchPreview {
  const past = before(matchDays, m.kickoffAt);
  const lines = past.map((x) => ({ m: x, lines: scoreMatch(x, rules) }));
  const teams = m.draw ? { A: [...m.draw.teamA, ...(m.draw.floater && m.draw.floaterFirstHalf === "A" ? [m.draw.floater] : [])], B: [...m.draw.teamB, ...(m.draw.floater && m.draw.floaterFirstHalf !== "A" ? [m.draw.floater] : [])] } : null;
  // No sheet yet: everyone already in a Pick 7 team, so ownership still shows.
  const ids = teams ? [...teams.A, ...teams.B] : [...new Set(m.attendees.length ? m.attendees : Object.keys(live.selected))];
  const players = ids.map((id): PreviewPlayer => {
    const mine = lines.filter((x) => x.lines.has(id));
    const last5 = mine.slice(-5);
    return {
      playerId: id,
      side: teams ? (teams.A.includes(id) ? "A" : "B") : null,
      position: getPlayer(id)?.position ?? null,
      form: formStrip(matchDays, id, m.kickoffAt, false).map((f) => f.result),
      formPoints: last5.reduce((a, x) => a + x.lines.get(id)!.points, 0),
      apps: mine.length,
      goals: mine.reduce((a, x) => a + x.lines.get(id)!.goals, 0),
      assists: mine.reduce((a, x) => a + x.lines.get(id)!.assists, 0),
      selectedBy: live.teams ? (live.selected[id] ?? 0) / live.teams : 0,
      captainedBy: live.teams ? (live.captained[id] ?? 0) / live.teams : 0,
    };
  });
  const sideForm: Record<Side, number> = { A: 0, B: 0 };
  for (const p of players) if (p.side) sideForm[p.side] += p.formPoints;
  return { teams, h2h: headToHeadRecord(matchDays, m.kickoffAt, false), players, sideForm, pick7Teams: live.teams };
}

// ---------------------------------------------------------------------------
// Fantasy lens (played matches)
// ---------------------------------------------------------------------------

export interface FantasyLine {
  playerId: string;
  side: Side | null;
  total: number;
  parts: { kind: ContributionKind; points: number; count: number }[];
  /** Share of locked sevens (0..1). */
  ownership: number;
}

export interface FantasyLens {
  lines: FantasyLine[];
  selectors: number;
  mostPicked: { playerId: string; count: number; share: number }[];
  mostCaptained: { playerId: string; count: number; share: number }[];
  /** Best haul from someone few managers picked. */
  differential: { playerId: string; points: number; share: number } | null;
}

export const DIFFERENTIAL_MAX_SHARE = 0.25;

export function fantasyLens(m: MatchDay, rules: ScoringRules = DEFAULT_RULES, selections: readonly Selection[] = m.selections): FantasyLens {
  const items = matchItems(m, rules);
  const n = selections.length;
  const picked = new Map<string, number>();
  const capped = new Map<string, number>();
  for (const s of selections) {
    for (const id of new Set(s.picks)) picked.set(id, (picked.get(id) ?? 0) + 1);
    if (s.captain) capped.set(s.captain, (capped.get(s.captain) ?? 0) + 1);
  }
  const share = (id: string) => (n ? (picked.get(id) ?? 0) / n : 0);
  const lines: FantasyLine[] = [...items].map(([playerId, list]) => {
    const parts = new Map<ContributionKind, { kind: ContributionKind; points: number; count: number }>();
    for (const it of list) {
      const p = parts.get(it.kind) ?? { kind: it.kind, points: 0, count: 0 };
      p.points += it.points;
      p.count++;
      parts.set(it.kind, p);
    }
    return { playerId, side: sideIn(m, playerId), total: list.reduce((a, it) => a + it.points, 0), parts: [...parts.values()], ownership: share(playerId) };
  });
  lines.sort((a, b) => b.total - a.total || playerName(a.playerId).localeCompare(playerName(b.playerId)));
  const top = (map: Map<string, number>, k: number) =>
    [...map].sort((a, b) => b[1] - a[1] || playerName(a[0]).localeCompare(playerName(b[0]))).slice(0, k).map(([playerId, count]) => ({ playerId, count, share: n ? count / n : 0 }));
  const diff = n
    ? lines.filter((l) => l.total > 0 && l.ownership <= DIFFERENTIAL_MAX_SHARE).sort((a, b) => b.total - a.total || a.ownership - b.ownership)[0]
    : undefined;
  return {
    lines,
    selectors: n,
    mostPicked: top(picked, 5),
    mostCaptained: top(capped, 3),
    differential: diff ? { playerId: diff.playerId, points: diff.total, share: diff.ownership } : null,
  };
}

// ---------------------------------------------------------------------------
// Season cards & series
// ---------------------------------------------------------------------------

export interface SeasonCards {
  matches: number;
  goldenBoot: { playerId: string; goals: number; assists: number }[];
  /** Consecutive appearances with a goal. */
  streaks: { playerId: string; current: number; best: number }[];
  hatTricks: { playerId: string; matchId: string; date: string; goals: number }[];
  /** Simulated: saves from the Match Centre generator (plus any real ones entered). */
  ironKeeper: { playerId: string; saves: number }[];
}

/** Season so far, up to and including the match kicking off at `uptoKickoff` (or everything). */
export function seasonCards(matchDays: readonly MatchDay[], uptoKickoff?: string, rules: ScoringRules = DEFAULT_RULES): SeasonCards {
  const ms = before(matchDays, uptoKickoff, true);
  const goals = new Map<string, number>();
  const assists = new Map<string, number>();
  const streak = new Map<string, { current: number; best: number }>();
  const hatTricks: SeasonCards["hatTricks"] = [];
  const saves = new Map<string, number>();
  for (const m of ms) {
    const lines = scoreMatch(m, rules);
    for (const [id, l] of lines) {
      goals.set(id, (goals.get(id) ?? 0) + l.goals);
      assists.set(id, (assists.get(id) ?? 0) + l.assists);
      const st = streak.get(id) ?? { current: 0, best: 0 };
      st.current = l.goals > 0 ? st.current + 1 : 0;
      st.best = Math.max(st.best, st.current);
      streak.set(id, st);
      if (l.goals >= 3) hatTricks.push({ playerId: id, matchId: m.id, date: m.date, goals: l.goals });
    }
    for (const p of generateMatchCentre(m, { points: Object.fromEntries([...lines].map(([id, l]) => [id, l.points])) }).players) if (p.saves) saves.set(p.playerId, (saves.get(p.playerId) ?? 0) + p.saves);
  }
  const byName = (a: string, b: string) => playerName(a).localeCompare(playerName(b));
  return {
    matches: ms.length,
    goldenBoot: [...goals]
      .filter(([, g]) => g > 0)
      .map(([playerId, g]) => ({ playerId, goals: g, assists: assists.get(playerId) ?? 0 }))
      .sort((a, b) => b.goals - a.goals || b.assists - a.assists || byName(a.playerId, b.playerId))
      .slice(0, 5),
    streaks: [...streak]
      .filter(([, s]) => s.best > 0)
      .map(([playerId, s]) => ({ playerId, ...s }))
      .sort((a, b) => b.best - a.best || b.current - a.current || byName(a.playerId, b.playerId))
      .slice(0, 5),
    hatTricks: hatTricks.sort((a, b) => b.date.localeCompare(a.date) || b.goals - a.goals),
    ironKeeper: [...saves]
      .map(([playerId, n]) => ({ playerId, saves: n }))
      .sort((a, b) => b.saves - a.saves || byName(a.playerId, b.playerId))
      .slice(0, 5),
  };
}

export interface SeasonPlayerTotals {
  playerId: string;
  apps: number;
  goals: number;
  assists: number;
  points: number;
  motm: number;
  wins: number;
  /** Simulated. */
  avgRating: number;
  shots: number;
  saves: number;
}

export interface SeasonSeries {
  weeks: { matchId: string; date: string; attendance: number; score: Record<Side, number> }[];
  /** Cumulative goals / assists after each week, per player who has any. */
  cumulative: { playerId: string; goals: number[]; assists: number[] }[];
  totals: SeasonPlayerTotals[];
}

export function seasonSeries(matchDays: readonly MatchDay[], rules: ScoringRules = DEFAULT_RULES): SeasonSeries {
  const ms = realMatches(matchDays);
  const totals = new Map<string, SeasonPlayerTotals & { ratingSum: number }>();
  const weekly = ms.map((m) => {
    const lines = scoreMatch(m, rules);
    const gen = new Map(generateMatchCentre(m, { points: Object.fromEntries([...lines].map(([id, l]) => [id, l.points])) }).players.map((p) => [p.playerId, p]));
    for (const [id, l] of lines) {
      const t = totals.get(id) ?? { playerId: id, apps: 0, goals: 0, assists: 0, points: 0, motm: 0, wins: 0, avgRating: 0, shots: 0, saves: 0, ratingSum: 0 };
      const g = gen.get(id);
      t.apps++;
      t.goals += l.goals;
      t.assists += l.assists;
      t.points += l.points;
      t.motm += l.motm;
      t.wins += l.wins;
      t.shots += g?.shots ?? 0;
      t.saves += g?.saves ?? 0;
      t.ratingSum += g?.rating ?? 0;
      totals.set(id, t);
    }
    return { m, lines };
  });
  const ids = [...totals.keys()].filter((id) => totals.get(id)!.goals + totals.get(id)!.assists > 0);
  const cumulative = ids.map((id) => {
    let g = 0;
    let a = 0;
    const goals: number[] = [];
    const assists: number[] = [];
    for (const w of weekly) {
      g += w.lines.get(id)?.goals ?? 0;
      a += w.lines.get(id)?.assists ?? 0;
      goals.push(g);
      assists.push(a);
    }
    return { playerId: id, goals, assists };
  });
  return {
    weeks: weekly.map(({ m }) => ({ matchId: m.id, date: m.date, attendance: m.attendees.length, score: scoreline(m.events) })),
    cumulative,
    totals: [...totals.values()]
      .map(({ ratingSum, ...t }) => ({ ...t, avgRating: t.apps ? Math.round((ratingSum / t.apps) * 10) / 10 : 0 }))
      .sort((a, b) => b.points - a.points || playerName(a.playerId).localeCompare(playerName(b.playerId))),
  };
}
