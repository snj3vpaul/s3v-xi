/**
 * Squad pulse: the week-by-week story behind the squad cards.
 *
 * Everything is derived from played scorecards (nothing stored), so the cards and
 * charts move the moment an admin saves a scoresheet.
 *
 * Metrics (our own, chosen to be fun rather than definitive):
 * - Rating timeline: each player's card rating after every played gameweek
 *   (scouted level + form, see ratingForm.ts).
 * - This week's movers: rating change from the latest played match.
 * - Carry share: of all the points their side scored that night, the share this
 *   player earned, averaged over the games they played ("who carried their side").
 * - Duos: assister → scorer pairs.
 * - Goal DNA: what kind of goals a player scores (from the optional goal-type tags).
 */
import { getPlayer, playerName, type Position } from "@/config/club";
import { GOAL_STYLE_LABEL, scoreMatch, winnerOf, type ScoringRules } from "@/lib/scoring/rules";
import { formOvr, type FormLine, type FormRating } from "./ratingForm";
import type { GoalStyle, MatchDay } from "./types";

export interface RatingPoint {
  matchId: string;
  date: string;
  ovr: number;
  /** Change that gameweek (0 if they didn't play). */
  change: number;
  played: boolean;
}

/** A player's card rating after every played gameweek, oldest first (all fixtures, not only theirs). */
export function ratingTimeline(played: readonly MatchDay[], base: number, form: FormLine): RatingPoint[] {
  const byMatch = new Map(form.rounds.map((r) => [r.matchId, r]));
  let total = 0;
  return played.map((m) => {
    const r = byMatch.get(m.id);
    total += r?.change ?? 0;
    return { matchId: m.id, date: m.date, ovr: formOvr(base, total, form.fixed), change: r?.change ?? 0, played: !!r };
  });
}

export interface Mover {
  id: string;
  name: string;
  position: Position;
  before: number;
  after: number;
  delta: number;
  /** Points scored in the latest match. */
  points: number;
  goals: number;
  assists: number;
  result: "won" | "drew" | "lost" | null;
}

export interface Impact {
  id: string;
  name: string;
  position: Position;
  games: number;
  points: number;
  goals: number;
  assists: number;
  motm: number;
  wins: number;
  draws: number;
  losses: number;
  /** Average share of their side's points that night (0–1). */
  carry: number;
  goalTypes: Partial<Record<GoalStyle, number>>;
}

export interface Duo {
  from: string;
  to: string;
  count: number;
}

export interface Fact {
  key: string;
  title: string;
  who: string[];
  /** The big figure, already formatted. */
  value: string;
  detail: string;
  tone: "up" | "down" | "neutral";
}

export interface SquadPulse {
  /** Latest played match (the week the movers are about), or null before any. */
  latest: { matchId: string; date: string; gw: number; score: string } | null;
  timelines: Map<string, RatingPoint[]>;
  movers: Mover[];
  /** Players who sat out the latest match. */
  satOut: string[];
  impact: Impact[];
  duos: Duo[];
  facts: Fact[];
}

const sideOf = (m: MatchDay, id: string) => (m.draw?.teamA.includes(id) ? "A" : m.draw?.teamB.includes(id) ? "B" : null);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function squadPulse(
  played: readonly MatchDay[],
  allFixtures: readonly MatchDay[],
  rules: ScoringRules,
  squad: readonly FormRating[],
): SquadPulse {
  const timelines = new Map(squad.map((r) => [r.id, ratingTimeline(played, r.baseOvr, r.form)]));
  const pos = (id: string): Position => squad.find((r) => r.id === id)?.position ?? getPlayer(id)?.position ?? "CM";

  // Per-match lines once.
  const lines = played.map((m) => ({ m, lines: scoreMatch(m, rules), winner: winnerOf(m) }));

  // Impact across the season.
  const impact = new Map<string, Impact>();
  const get = (id: string) => {
    let x = impact.get(id);
    if (!x) {
      x = { id, name: playerName(id), position: pos(id), games: 0, points: 0, goals: 0, assists: 0, motm: 0, wins: 0, draws: 0, losses: 0, carry: 0, goalTypes: {} };
      impact.set(id, x);
    }
    return x;
  };
  const duoCount = new Map<string, number>();
  for (const { m, lines: ls, winner } of lines) {
    const sideTotal = { A: 0, B: 0 };
    for (const l of ls.values()) {
      const s = sideOf(m, l.playerId);
      if (s) sideTotal[s] += Math.max(0, l.points);
    }
    for (const l of ls.values()) {
      const x = get(l.playerId);
      const s = sideOf(m, l.playerId);
      x.games++;
      x.points += l.points;
      x.goals += l.goals;
      x.assists += l.assists;
      x.motm += l.motm;
      if (s && !m.noResult) {
        if (winner === null) x.draws++;
        else if (winner === s) x.wins++;
        else x.losses++;
      }
      x.carry += s && sideTotal[s] > 0 ? Math.max(0, l.points) / sideTotal[s] : 0;
    }
    for (const e of m.events) {
      if (e.kind === "own_goal") continue;
      if (e.style) {
        const t = get(e.scorerId).goalTypes;
        t[e.style] = (t[e.style] ?? 0) + 1;
      }
      if (e.assistId && e.assistId !== e.scorerId) {
        const k = `${e.assistId}>${e.scorerId}`;
        duoCount.set(k, (duoCount.get(k) ?? 0) + 1);
      }
    }
  }
  const impacts = [...impact.values()]
    .filter((x) => x.games > 0)
    .map((x) => ({ ...x, carry: x.carry / x.games }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  const duos = [...duoCount]
    .map(([k, count]) => {
      const [from, to] = k.split(">");
      return { from, to, count };
    })
    .sort((a, b) => b.count - a.count || a.from.localeCompare(b.from));

  // This week's movers (latest played match).
  const last = lines.at(-1);
  let movers: Mover[] = [];
  let satOut: string[] = [];
  let latest: SquadPulse["latest"] = null;
  if (last) {
    const { m, lines: ls, winner } = last;
    const gw = [...allFixtures].sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt)).findIndex((x) => x.id === m.id) + 1;
    const sc = { A: 0, B: 0 };
    for (const e of m.events) sc[e.side]++;
    latest = { matchId: m.id, date: m.date, gw, score: `White ${sc.A}–${sc.B} Red` };
    movers = squad
      .filter((r) => ls.has(r.id))
      .map((r) => {
        const tl = timelines.get(r.id)!;
        const now = tl.at(-1)!;
        const before = tl.length > 1 ? tl.at(-2)!.ovr : r.baseOvr;
        const l = ls.get(r.id)!;
        const s = sideOf(m, r.id);
        return {
          id: r.id,
          name: r.name,
          position: r.position,
          before,
          after: now.ovr,
          delta: now.ovr - before,
          points: l.points,
          goals: l.goals,
          assists: l.assists,
          result: !s || m.noResult ? null : winner === null ? "drew" : winner === s ? "won" : "lost",
        } satisfies Mover;
      })
      .sort((a, b) => b.delta - a.delta || b.points - a.points || a.name.localeCompare(b.name));
    satOut = squad.filter((r) => !ls.has(r.id)).map((r) => r.id);
  }

  return { latest, timelines, movers, satOut, impact: impacts, duos, facts: facts(movers, impacts, duos, timelines, squad) };
}

/** A handful of headline awards; only the ones the data supports appear. */
function facts(movers: Mover[], impact: Impact[], duos: Duo[], timelines: Map<string, RatingPoint[]>, squad: readonly FormRating[]): Fact[] {
  const out: Fact[] = [];
  const top = <T,>(xs: T[], f: (x: T) => number) => {
    const best = Math.max(...xs.map(f));
    return { best, who: xs.filter((x) => f(x) === best) };
  };

  if (movers.some((m) => m.delta > 0)) {
    const { best, who } = top(movers, (m) => m.delta);
    out.push({ key: "climber", title: "Biggest climber", who: who.map((m) => m.id), value: `▲${best}`, detail: who.length > 1 ? "Shared top spot this week" : `${who[0].points} pts this week`, tone: "up" });
  }
  if (movers.some((m) => m.delta < 0)) {
    const { best, who } = top(movers, (m) => -m.delta);
    out.push({ key: "faller", title: "Tough week", who: who.map((m) => m.id), value: `▼${best}`, detail: "Quiet night on the losing side", tone: "down" });
  }
  const regulars = impact.filter((x) => x.games >= 1 && x.points > 0);
  if (regulars.length) {
    const { best, who } = top(regulars, (x) => Math.round(x.carry * 100));
    out.push({ key: "carry", title: "Carried their side", who: who.map((x) => x.id), value: `${best}%`, detail: "of their side's points, per game", tone: "neutral" });
  }
  if (impact.some((x) => x.goals > 0)) {
    const { best, who } = top(impact, (x) => x.goals);
    out.push({ key: "goals", title: "Goal machine", who: who.map((x) => x.id), value: String(best), detail: plural(best, "goal") + " this season", tone: "neutral" });
  }
  if (impact.some((x) => x.assists > 0)) {
    const { best, who } = top(impact, (x) => x.assists);
    out.push({ key: "creator", title: "Chief creator", who: who.map((x) => x.id), value: String(best), detail: plural(best, "assist") + " this season", tone: "neutral" });
  }
  // A duo only counts once it's happened more than once.
  if (duos.length && duos[0].count >= 2) {
    const d = duos[0];
    out.push({ key: "duo", title: "Best duo", who: [d.from, d.to], value: `×${d.count}`, detail: `${playerName(d.from)} → ${playerName(d.to)}`, tone: "neutral" });
  }
  // Season climber: most above their scouted level (not fixed).
  const risen = squad.filter((r) => !r.form.fixed).map((r) => ({ id: r.id, d: (timelines.get(r.id)?.at(-1)?.ovr ?? r.baseOvr) - r.baseOvr }));
  if (risen.some((x) => x.d > 0)) {
    const { best, who } = top(risen, (x) => x.d);
    out.push({ key: "season", title: "Rising star", who: who.map((x) => x.id), value: `+${best}`, detail: "above their scouted level", tone: "up" });
  }
  const typed = impact.flatMap((x) => Object.entries(x.goalTypes).map(([t, n]) => ({ id: x.id, t: t as GoalStyle, n: n ?? 0 })));
  if (typed.length) {
    const { best, who } = top(typed, (x) => x.n);
    const w = who[0];
    out.push({ key: "dna", title: `${GOAL_STYLE_LABEL[w.t]} specialist`, who: [w.id], value: String(best), detail: `${plural(best, "goal")}: ${GOAL_STYLE_LABEL[w.t].toLowerCase()}`, tone: "neutral" });
  }
  const unbeaten = impact.filter((x) => x.games >= 2 && x.losses === 0);
  if (unbeaten.length && unbeaten.length <= 6) {
    const most = Math.max(...unbeaten.map((x) => x.games));
    out.push({ key: "unbeaten", title: "Still unbeaten", who: unbeaten.map((x) => x.id), value: String(most), detail: `games without a defeat${unbeaten.length > 1 ? ", the longest run" : ""}`, tone: "up" });
  }
  return out;
}
