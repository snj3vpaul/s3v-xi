/** Chapter 05 – Fantasy Lens: real points per player by rule, Pick 7 most picked / captained, the differential. */
import { playerName } from "@/config/club";
import type { ContributionKind } from "@/lib/scoring/rules";
import type { FantasyLens as Lens } from "@/lib/matchCentre/league";
import { InView } from "./InView";
import { pct, SideMark } from "./parts";

export const PART_LABEL: Record<ContributionKind, string> = {
  goal: "Goals",
  assist: "Assists",
  second_assist: "Pre-assists",
  motm: "MOTM",
  win: "Win",
  fair_play: "Fair play",
  defence: "Defence",
  own_goal: "Own goals",
  rotation: "Missed rotation",
  captain: "Captain",
};

const ORDER: ContributionKind[] = ["goal", "assist", "second_assist", "motm", "win", "defence", "fair_play", "own_goal", "rotation"];

export function FantasyLens({ lens }: { lens: Lens }) {
  const max = Math.max(1, ...lens.lines.map((l) => l.parts.filter((p) => p.points > 0).reduce((a, p) => a + p.points, 0)));
  const used = ORDER.filter((k) => lens.lines.some((l) => l.parts.some((p) => p.kind === k)));
  return (
    <div className="mc-fantasy">
      <InView as="figure" className="panel mc-figure">
        <figcaption>
          <div className="chart-title">Where the points came from</div>
          <div className="chart-sub">Every player&apos;s match points, split by rule. Real: straight from the scorecard. Captains double this in Pick 7.</div>
        </figcaption>
        <div className="legend" aria-hidden>
          {used.map((k) => <span key={k}><span className={`swatch part-${k}`} /> {PART_LABEL[k]}</span>)}
        </div>
        <ol className="mc-points">
          {lens.lines.map((l, i) => (
            <li key={l.playerId} style={{ "--i": i } as React.CSSProperties}>
              <span className="mc-points-name">{l.side && <SideMark side={l.side} />} {playerName(l.playerId)}</span>
              <span className="mc-points-bar" role="img" aria-label={`${playerName(l.playerId)} ${l.total} points: ${l.parts.map((p) => `${PART_LABEL[p.kind]} ${p.points > 0 ? "+" : ""}${p.points}`).join(", ")}`}>
                {ORDER.flatMap((k) => l.parts.filter((p) => p.kind === k && p.points > 0)).map((p) => (
                  <span key={p.kind} className={`part-${p.kind}`} style={{ width: `${(p.points / max) * 100}%` }} title={`${PART_LABEL[p.kind]} +${p.points}`} />
                ))}
                {l.parts.filter((p) => p.points < 0).map((p) => (
                  <span key={p.kind} className="mc-points-neg" title={`${PART_LABEL[p.kind]} ${p.points}`}>{p.points}</span>
                ))}
              </span>
              <b className={`num mc-points-total${l.total < 0 ? " neg" : ""}`}>{l.total}</b>
            </li>
          ))}
        </ol>
        <details className="table-view">
          <summary>View as table</summary>
          <div className="table-wrap" style={{ marginTop: "0.5rem" }}>
            <table>
              <thead><tr><th>Player</th>{used.map((k) => <th key={k} className="r">{PART_LABEL[k]}</th>)}<th className="r">Total</th></tr></thead>
              <tbody>
                {lens.lines.map((l) => (
                  <tr key={l.playerId}>
                    <td>{playerName(l.playerId)}</td>
                    {used.map((k) => <td key={k} className="r num">{l.parts.find((p) => p.kind === k)?.points ?? ""}</td>)}
                    <td className="r num"><b>{l.total}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <div className="chart-source">Source: RSFC match-day scorecard and the scoring rules for this match.</div>
      </InView>

      <div className="mc-pick7 grid grid-3">
        <div className="panel">
          <p className="label">Most picked</p>
          {lens.selectors ? (
            <ol className="mc-rank">
              {lens.mostPicked.map((x) => (
                <li key={x.playerId}><span>{playerName(x.playerId)}</span><span className="mc-rank-bar"><span style={{ width: pct(x.share) }} /></span><b className="num">{pct(x.share)}</b></li>
              ))}
            </ol>
          ) : <p className="muted small">No Pick 7 teams were locked for this match.</p>}
        </div>
        <div className="panel">
          <p className="label">Most captained</p>
          {lens.mostCaptained.length ? (
            <ol className="mc-rank">
              {lens.mostCaptained.map((x) => (
                <li key={x.playerId}><span>{playerName(x.playerId)}</span><span className="mc-rank-bar"><span style={{ width: pct(x.share) }} /></span><b className="num">{x.count}</b></li>
              ))}
            </ol>
          ) : <p className="muted small">No armbands this week.</p>}
          {lens.mostCaptained[0] && (
            <p className="small muted" style={{ marginBottom: 0 }}>
              {playerName(lens.mostCaptained[0].playerId)} scored {lens.lines.find((l) => l.playerId === lens.mostCaptained[0].playerId)?.total ?? 0}, so {(lens.lines.find((l) => l.playerId === lens.mostCaptained[0].playerId)?.total ?? 0) * 2} for each manager who gave them the armband.
            </p>
          )}
        </div>
        <div className="panel mc-diff">
          <p className="label">Differential of the week</p>
          {lens.differential ? (
            <>
              <p className="mc-diff-name">{playerName(lens.differential.playerId)}</p>
              <p className="small" style={{ margin: 0 }}>
                <b className="num">{lens.differential.points}</b> points, in {pct(lens.differential.share)} of teams.{" "}
                {lens.differential.share > 0 ? "The few who had them are smiling." : "Nobody had them. Worth a look next week."}
              </p>
            </>
          ) : (
            <p className="muted small">{lens.selectors ? "Nobody owned by a quarter of teams or fewer scored." : "Needs locked Pick 7 teams."}</p>
          )}
        </div>
      </div>
      {lens.selectors > 0 && <p className="small muted">From the {lens.selectors} Pick 7 {lens.selectors === 1 ? "team" : "teams"} locked at kick-off.</p>}
    </div>
  );
}
