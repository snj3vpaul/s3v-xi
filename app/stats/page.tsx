import type { Metadata } from "next";
import { ROSTER, isDropIn, playerName } from "@/config/club";
import { deriveSeason, selectorName } from "@/lib/league/derive";
import { shortDate } from "@/lib/format";
import { getState } from "@/lib/server/store";
import Link from "next/link";
import { randomSimSeed, simulateSeason } from "@/lib/league/simulate";
import { ChartFrame, Swatch } from "@/components/charts/ChartFrame";
import { ContributionMatrix, MatrixLegend } from "@/components/charts/ContributionMatrix";
import { GoalInvolvement } from "@/components/charts/GoalInvolvement";
import { SeasonRace } from "@/components/charts/SeasonRace";
import { Sparkline } from "@/components/charts/Sparkline";
import { Empty, Kicker, Name } from "@/components/ui";
import { SeasonLine } from "@/components/SeasonLine";
import { seasonMoments } from "@/lib/league/moments";
import { hasShotLog, seasonShots } from "@/lib/league/shotStats";
import { SquadPulse } from "@/components/squad/SquadPulse";
import { squadPulse } from "@/lib/league/squadPulse";
import { formMoves, squadWithForm } from "@/lib/league/ratingForm";
import { seasonSeries } from "@/lib/matchCentre/league";
import { SeasonCentre } from "@/components/matchCentre/SeasonCentre";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Season charts" };

/** Weeks in the example season (`/stats?example=<seed>`). */
const EXAMPLE_WEEKS = 8;

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ example?: string }> }) {
  const { example } = await searchParams;
  const exampleSeed = example?.replace(/[^a-z0-9]/gi, "").slice(0, 12) || null;
  const state = exampleSeed ? simulateSeason(exampleSeed, EXAMPLE_WEEKS).state : await getState();
  const { played, standings, selectors, rules } = deriveSeason(state);

  if (played.length === 0)
    return (
      <main className="wrap stack-lg">
        <header className="stack">
          <Kicker label="The numbers" no="Stats" />
          <h1>Season <em>charts.</em></h1>
        </header>
        <Empty>
          <span className="stack" style={{ alignItems: "center" }}>
            <span>Charts appear after the first scorecard is in. Want to see how they&apos;ll look?</span>
            <span className="row" style={{ justifyContent: "center" }}>
              <Link className="btn btn-primary" href={`/stats?example=${randomSimSeed()}`}>See an example season</Link>
              <Link className="btn" href="/simulate">Simulate a sample Thursday</Link>
            </span>
          </span>
        </Empty>
      </main>
    );

  const labels = played.map((m) => shortDate(m.date));
  const squad = squadWithForm(formMoves(played, standings));
  const pulse = squadPulse(played, state.matchDays, rules, squad);
  const active = standings.filter((r) => r.played > 0);
  const rosterOrder = new Map(ROSTER.map((p, i) => [p.id, i]));
  const race = active
    .map((r) => {
      let run = 0;
      return {
        id: r.playerId,
        name: playerName(r.playerId),
        dropin: isDropIn(r.playerId),
        cumulative: played.map((m) => (run += r.perMatch[m.id] ?? 0)),
      };
    })
    .sort((a, b) => (rosterOrder.get(a.id) ?? 99) - (rosterOrder.get(b.id) ?? 99));
  const involvement = active.map((r) => ({
    id: r.playerId,
    name: playerName(r.playerId),
    goals: r.goals,
    assists: r.assists,
    dropin: isDropIn(r.playerId),
  }));
  const through = `Season to date · ${played.length} match day${played.length === 1 ? "" : "s"} through ${labels.at(-1)}`;

  return (
    <main className="wrap stack-lg">
      <header className="stack">
        <Kicker label="The numbers" no="Stats" />
        <h1>Season <em>charts.</em></h1>
        <p className="lede">{through}. Hover or tap any mark for exact values; every chart has a table view.</p>
      </header>
      {exampleSeed && (
        <div className="example-banner" role="note">
          <span>
            <b>Example season.</b> {played.length} made-up Thursdays run through the real scoring, so you can see how these charts work. None of it is real or saved.
          </span>
          <span className="row">
            <Link className="btn btn-sm" href={`/stats?example=${randomSimSeed()}`}>Another example</Link>
            <Link className="btn btn-sm" href="/simulate">One Thursday, explained</Link>
            <Link href="/stats">Back to real stats</Link>
          </span>
        </div>
      )}

      <SeasonLine moments={seasonMoments(state.matchDays, rules)} fixtures={exampleSeed ? 31 : Math.max(state.matchDays.length, played.length)} example={!!exampleSeed} />

      <nav className="stats-nav" aria-label="Jump to a chart">
        <a href="#pulse">This week</a>
        <a href="#race">Race</a>
        <a href="#involvement">Goals</a>
        <a href="#form">Form</a>
        <a href="#matrix">Every match</a>
        <a href="#accuracy">Pick 7 accuracy</a>
        <a href="#season-centre">Compare players</a>
      </nav>

      <SquadPulse pulse={pulse} squad={squad} />

      <ChartFrame
        id="race"
          title="The season race"
        units="Cumulative points after each match day · highlight up to five players"
        table={
          <table>
            <thead><tr><th>Player</th>{labels.map((l, i) => <th key={i} className="r">{l}</th>)}</tr></thead>
            <tbody>{race.map((s) => <tr key={s.id}><td>{s.name}</td>{s.cumulative.map((v, i) => <td key={i} className="r">{v}</td>)}</tr>)}</tbody>
          </table>
        }
      >
        <SeasonRace labels={labels} series={race} initial={active.slice(0, 5).map((r) => r.playerId)} />
      </ChartFrame>

      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <ChartFrame
          id="involvement"
          title="Goal involvement"
          units="Goals + assists per player, season to date"
          legend={
            <>
              <span><Swatch color="var(--s1)" /> Goals</span>
              <span><Swatch color="var(--s2)" /> Assists</span>
              <span><Swatch color="var(--text-2)" hatch /> Hatched = drop-in</span>
            </>
          }
          table={
            <table>
              <thead><tr><th>Player</th><th className="r">Goals</th><th className="r">Assists</th><th className="r">Total</th></tr></thead>
              <tbody>{involvement.filter((r) => r.goals + r.assists).sort((a, b) => b.goals + b.assists - a.goals - a.assists).map((r) => <tr key={r.id}><td><Name id={r.id} /></td><td className="r">{r.goals}</td><td className="r">{r.assists}</td><td className="r">{r.goals + r.assists}</td></tr>)}</tbody>
            </table>
          }
        >
          <GoalInvolvement rows={involvement} />
        </ChartFrame>

        <ChartFrame id="form" title="Form guide" units="Points in each player's last five match days played (oldest → newest)">
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "0.5rem" }}>
            {active.map((r) => (
              <div key={r.playerId} className="row spread" style={{ padding: "0.35rem 0.5rem", background: "var(--bg)", borderRadius: 8 }}>
                <span className="small" style={{ whiteSpace: "nowrap" }}><Name id={r.playerId} /></span>
                <Sparkline values={r.form} width={64} height={22} />
              </div>
            ))}
          </div>
        </ChartFrame>
      </div>

      <ChartFrame id="matrix" title="Contribution matrix" units="Points earned per player per match day · rows ordered by table position" legend={<MatrixLegend />}>
        <ContributionMatrix players={active.map((r) => ({ id: r.playerId, perMatch: r.perMatch }))} matches={played.map((m, i) => ({ id: m.id, label: labels[i] }))} />
      </ChartFrame>

      {(() => {
        const logged = played.filter(hasShotLog);
        if (logged.length < 3) return null; /* a couple of nights is noise, not a percentage */
        const rows = seasonShots(logged).sort((a, b) => b.shots - a.shots || b.goals - a.goals || b.saves - a.saves || playerName(a.playerId).localeCompare(playerName(b.playerId)));
        const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "–");
        return (
          <ChartFrame
            id="shooting"
          title="Shooting & saves"
            units={`From the live shot tally · ${logged.length} match day${logged.length === 1 ? "" : "s"} counted · goals count as shots on target`}
            source="Shots, attempts on goal and saves tapped in by the scorekeeper. Names are optional, so team totals can be higher than the players' sum."
          >
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Player</th><th className="r">Shots</th><th className="r" title="Shots on target, including goals">On tgt</th><th className="r">Goals</th>
                    <th className="r" title="Share of shots on target">Acc</th><th className="r" title="Share of shots scored">Conv</th><th className="r">Saves</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.playerId}>
                      <td><Name id={r.playerId} /></td>
                      <td className="r num">{r.shots}</td>
                      <td className="r num">{r.onTarget}</td>
                      <td className="r num">{r.goals}</td>
                      <td className="r num">{pct(r.onTarget, r.shots)}</td>
                      <td className="r num">{pct(r.goals, r.shots)}</td>
                      <td className="r num">{r.saves || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ChartFrame>
        );
      })()}

      <ChartFrame
        id="accuracy"
          title="Selector accuracy"
        units="Hit rate · share of each selector's picks who scored or assisted, all rounds"
        source="RSFC pick-7 entries scored against match-day scorecards."
        table={
          <table>
            <thead><tr><th>Selector</th><th className="r">Hits</th><th className="r">Picks</th><th className="r">Rate</th><th className="r">Pts</th></tr></thead>
            <tbody>{selectors.map((s) => <tr key={s.selectorId}><td>{selectorName(state, s.selectorId)}</td><td className="r">{s.hits}</td><td className="r">{s.totalPicks}</td><td className="r">{Math.round(s.hitRate * 100)}%</td><td className="r">{s.points}</td></tr>)}</tbody>
          </table>
        }
      >
        {selectors.length ? (
          <ol className="acc-bars">
            {[...selectors]
              .sort((a, b) => b.hitRate - a.hitRate || b.points - a.points)
              .map((s) => (
                <li key={s.selectorId}>
                  <span className="acc-name">{selectorName(state, s.selectorId)}</span>
                  <span className="acc-track" aria-hidden="true"><i style={{ width: `${Math.round(s.hitRate * 100)}%` }} /></span>
                  <span className="acc-val num">{Math.round(s.hitRate * 100)}%</span>
                  <span className="acc-sub">{s.hits} of {s.totalPicks} picks · {s.points} pts</span>
                </li>
              ))}
          </ol>
        ) : (
          <p className="muted">No pick-7 entries on played match days yet.</p>
        )}
      </ChartFrame>

      <SeasonCentre series={seasonSeries(state.matchDays, rules)} />
    </main>
  );
}
