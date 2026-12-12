import { Icon } from "@/components/Icon";
/*
 * League dashboard. Layout: Leaderboard ("who is winning, and who is moving?").
 * Built with the dashboard-design skill on this project's own tokens (bone, espresso,
 * forest for points, bib colours for the two sides); the project's design system wins.
 *
 * Deviations, on purpose:
 * - The page keeps the site's display H1 and kicker so it reads as part of the site.
 * - Deltas are neutral grey: goals and turnout are volumes, not good/bad metrics.
 * - Exact explanations live in title tooltips, the site's existing tooltip system.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { CLUB, POSITION_LABEL, type Position } from "@/config/club";
import { TEAM_NAMES } from "@/config/schedule";
import { buildDashboard, type DashRange, type Kpi } from "@/lib/league/dashboard";
import { selectorName, upcoming } from "@/lib/league/derive";
import { rulesFrom } from "@/lib/league/ledger";
import { buildPick7Table } from "@/lib/league/pick7Table";
import { shortDate } from "@/lib/format";
import { currentUser } from "@/lib/server/session";
import { getState } from "@/lib/server/store";
import { currentSides } from "@/lib/league/sides";
import { Mascot } from "@/components/Mascot";
import { DropInBadge, Empty, Kicker } from "@/components/ui";
import { isDropIn } from "@/config/club";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard" };

const KIND_LABEL: Record<string, string> = {
  open_play: "Open play",
  header: "Header",
  free_kick: "Free kick",
  penalty: "Penalty",
  deflection: "Deflection",
  own_goal: "Own goal",
};
const posLabel = (k: string) => (k in POSITION_LABEL ? POSITION_LABEL[k as Position].many : "Not in Pick 7");
const pct = (n: number, d: number) => (!d ? "—" : n / d < 0.001 ? "<0.1%" : `${Math.round((n / d) * 100)}%`);
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** Faint line, no axes; the dot marks the latest Thursday. */
function Spark({ values, w = 84, h = 28, lit = false }: { values: number[]; w?: number; h?: number; lit?: boolean }) {
  if (values.length < 2) return <span className="dash-spark-none" aria-hidden="true" />;
  const lo = Math.min(0, ...values);
  const hi = Math.max(1, ...values);
  const x = (i: number) => 2 + (i * (w - 6)) / (values.length - 1);
  const y = (v: number) => 3 + ((hi - v) * (h - 6)) / (hi - lo || 1);
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${d} L${x(values.length - 1).toFixed(1)},${h} L${x(0).toFixed(1)},${h} Z`;
  return (
    <svg className={`dash-spark${lit ? " is-lit" : ""}`} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={area} className="dash-spark-fill" />
      <path d={d} className="dash-spark-line" />
      <circle cx={x(values.length - 1)} cy={y(values.at(-1)!)} r={2.6} className="dash-spark-dot" />
    </svg>
  );
}

/** Neutral delta with a one-word baseline; small bases read "was N" instead of a percentage. */
function Delta({ k, unit = "" }: { k: Kpi; unit?: string }) {
  if (k.prev === null) return null; // season view: nothing to compare with, so say nothing
  const diff = Math.round((k.value - k.prev) * 10) / 10;
  if (Math.abs(k.prev) < 5) return <span className="dash-delta">was {k.prev}{unit}</span>;
  if (diff === 0) return <span className="dash-delta">±0 vs before</span>;
  return (
    <span className="dash-delta" title={`${k.prev}${unit} in the four Thursdays before`}>
      <Icon name={diff > 0 ? "up" : "down"} /> {Math.abs(diff)}{unit} vs before
    </span>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const q = await searchParams;
  const range: DashRange = q.range === "4" ? 4 : "season";
  const [state, me] = await Promise.all([getState(), currentUser()]);
  const sides = currentSides(state);
  const rules = rulesFrom(state.settings);
  const d = buildDashboard(state, rules, range);
  const latest = d.window.at(-1) ?? null;
  const next = upcoming(state);
  const pick7 = buildPick7Table(state, rules);
  const managersTotal = pick7.filter((r) => r.gw !== null).length;
  const sevensIn = pick7.filter((r) => r.gw !== null && r.status === "picked").length;
  const myRow = me ? pick7.find((r) => r.id === me.id) : undefined;
  const needsSeven = !!me && !!next && myRow?.status !== "picked";

  const topPlayers = d.players.slice(0, 10);
  const nightBest = latest ? Math.max(...d.players.map((p) => p.last ?? -Infinity)) : null;
  const topManagers = d.managers.slice(0, 10);
  const totalGoals = d.goals.value;
  const scored = d.goalsByPosition.reduce((t, x) => t + x.count, 0);
  const decided = d.results.A + d.results.B + d.results.draws;

  return (
    <main className="wrap stack-lg dash">
      <header className="dash-head">
        <div className="stack" style={{ gap: "0.4rem" }}>
          <Kicker label="The numbers" no="Dashboard" />
          <h1>
            League <em>dashboard.</em>
          </h1>
        </div>
        <div className="dash-tools">
          <nav className="dash-seg" aria-label="Range">
            <Link href="/dashboard" aria-current={range === "season" ? "true" : undefined} scroll={false}>Season</Link>
            <Link href="/dashboard?range=4" aria-current={range === 4 ? "true" : undefined} scroll={false}>Last 4</Link>
          </nav>
          {latest && (
            <span className="dash-fresh" title={`Includes every scoresheet up to ${shortDate(latest.date)}`}>
              <i aria-hidden="true" /> Through {shortDate(latest.date)}
            </span>
          )}
          {needsSeven && (
            <Link className="btn btn-primary btn-sm" href="/team">Pick your seven</Link>
          )}
        </div>
      </header>

      {d.window.length === 0 ? (
        <Empty>Numbers appear here after the first Thursday&apos;s scoresheet is in.</Empty>
      ) : (
        <>
          <section className="dash-kpis panel" aria-label="Headline numbers">
            <div className="dash-kpi" title="Every goal on the scoresheets in this range, own goals included">
              <span className="dash-kpi-l">Goals</span>
              <span className="dash-kpi-v num">{totalGoals}</span>
              <span className="dash-kpi-foot">
                <Delta k={d.goals} />
                <Spark values={d.goalSeries} lit />
              </span>
            </div>
            <div className="dash-kpi" title="Goals per Thursday, averaged over the range">
              <span className="dash-kpi-l">Per night</span>
              <span className="dash-kpi-v num">{d.goalsPerNight.value}</span>
              <span className="dash-kpi-foot"><Delta k={d.goalsPerNight} /></span>
            </div>
            <div className="dash-kpi" title="Players on the team sheet per Thursday, subs included">
              <span className="dash-kpi-l">Turnout</span>
              <span className="dash-kpi-v num">{d.turnout.value || "—"}</span>
              <span className="dash-kpi-foot"><Delta k={d.turnout} /></span>
            </div>
            <div className="dash-kpi" title={`${TEAM_NAMES.A} wins, draws and ${TEAM_NAMES.B} wins in this range`}>
              <span className="dash-kpi-l">{TEAM_NAMES.A} v {TEAM_NAMES.B}</span>
              <span className="dash-kpi-v num">
                {d.results.A}<span className="dash-kpi-sep">–</span>{d.results.draws}<span className="dash-kpi-sep">–</span>{d.results.B}
              </span>
              <span className="dash-kpi-foot">
                {decided > 0 && (
                  <span className="dash-wdl" aria-hidden="true">
                    <i className="is-A" style={{ flexGrow: d.results.A }} />
                    <i className="is-D" style={{ flexGrow: d.results.draws }} />
                    <i className="is-B" style={{ flexGrow: d.results.B }} />
                  </span>
                )}
                {/* The tooltip above never shows on a phone, so say what the three numbers are. */}
                <span className="dash-kpi-key">{TEAM_NAMES.A} wins · draws · {TEAM_NAMES.B} wins</span>
              </span>
            </div>
            <div className="dash-kpi" title={next ? `Managers with a valid seven saved for ${shortDate(next.date)}` : "No upcoming Thursday"}>
              <span className="dash-kpi-l">Sevens in</span>
              <span className="dash-kpi-v num">
                {next ? sevensIn : "—"}
                {next && <span className="dash-kpi-of"> of {managersTotal}</span>}
              </span>
              <span className="dash-kpi-foot">
                {next && <span className="dash-delta">for {shortDate(next.date)}</span>}
              </span>
            </div>
          </section>

          <section className="panel dash-board" aria-labelledby="dash-players-h">
            <div className="dash-card-head">
              <h2 id="dash-players-h">Players</h2>
              <span className="dash-card-sub">points · {range === "season" ? "season" : "last 4"} · latest night</span>
              <Link href="/table">Full table</Link>
            </div>
            <ol className="dash-lb">
              {topPlayers.map((p) => {
                const lit = latest !== null && p.last !== null && p.last === nightBest;
                return (
                  <li key={p.id} className="dash-lb-row">
                    <span className="dash-rank num">{p.rank}{p.sharedRank ? "=" : ""}</span>
                    <span className="dash-av" aria-hidden="true"><Mascot id={p.id} side={sides[p.id]} variant="head" size={30} /></span>
                    <span className="dash-who">
                      <Link href={`/squad#${p.id}`} className="dash-name">{p.name}</Link>
                      {isDropIn(p.id) && <DropInBadge />}
                      <span className="dash-detail">{p.position ? POSITION_LABEL[p.position].one : "Roster"} · {p.goals}G {p.assists}A</span>
                    </span>
                    <Spark values={p.series} lit={lit} />
                    <span className="dash-val num">{p.points}</span>
                    <span
                      className={`dash-pill num${p.last === null ? " is-out" : lit ? " is-lit" : ""}`}
                      title={p.last === null ? "Didn't play the latest Thursday" : lit ? "Best on the latest Thursday" : "Points on the latest Thursday"}
                    >
                      {p.last === null ? "out" : signed(p.last)}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          <div className="dash-pair">
            <section className="panel" aria-labelledby="dash-p7-h">
              <div className="dash-card-head">
                <h2 id="dash-p7-h">Pick 7</h2>
                <span className="dash-card-sub">points · hit rate</span>
                <Link href="/table#pick7">All managers</Link>
              </div>
              {topManagers.length ? (
                <ol className="dash-list">
                  {topManagers.map((m) => (
                    <li key={m.id} className="dash-list-row" style={{ ["--share" as string]: `${m.picks ? (m.hits / m.picks) * 100 : 0}%` }}>
                      <span className="dash-rank num">{m.rank}{m.sharedRank ? "=" : ""}</span>
                      <span className="dash-name">{selectorName(state, m.id)}</span>
                      <span className="dash-pill num" title="Points on the latest Thursday">{m.last === null ? "—" : signed(m.last)}</span>
                      <span className="dash-val num">{m.points}</span>
                      <span className="dash-share num" title={`${m.hits} of ${m.picks} picks scored or assisted`}>{pct(m.hits, m.picks)}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="muted">Pick 7 scores appear after the first Thursday with sevens locked. <Link href="/team">Pick your seven</Link></p>
              )}
            </section>

            <section className="panel" aria-labelledby="dash-goals-h">
              <div className="dash-card-head">
                <h2 id="dash-goals-h">Goals</h2>
                <span className="dash-card-sub">how · who</span>
                <Link href="/stats#involvement">Charts</Link>
              </div>
              <ol className="dash-list" aria-label="How the goals went in">
                {d.goalTypes.map((g) => (
                  <li key={g.key} className={`dash-list-row is-plain${g.key === "own_goal" ? " is-warm" : ""}`} style={{ ["--share" as string]: `${(g.count / totalGoals) * 100}%` }}>
                    <span className="dash-name">{KIND_LABEL[g.key] ?? g.key}</span>
                    <span className="dash-val num">{g.count}</span>
                    <span className="dash-share num">{pct(g.count, totalGoals)}</span>
                  </li>
                ))}
              </ol>
              <h3 className="dash-sub-h">By position</h3>
              <ol className="dash-list" aria-label="Goals by the scorer's Pick 7 position">
                {d.goalsByPosition.map((g) => (
                  <li key={g.key} className="dash-list-row is-plain" style={{ ["--share" as string]: `${(g.count / scored) * 100}%` }}>
                    <span className="dash-name">{posLabel(g.key)}</span>
                    <span className="dash-val num">{g.count}</span>
                    <span className="dash-share num">{pct(g.count, scored)}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
          <p className="small muted dash-foot">
            {CLUB.leagueName} · {d.window.length} of {d.seasonPlayed} Thursdays · from the match-day scoresheets
          </p>
        </>
      )}
    </main>
  );
}
