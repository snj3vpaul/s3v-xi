/** Chapter 02: cumulative xG by minute for both sides, goals marked on the lines. */
import { playerName } from "@/config/club";
import { fmtMinute } from "@/lib/league/matchClock";
import type { Side } from "@/lib/league/types";
import type { MatchCentreData } from "@/lib/matchCentre/types";
import { InView } from "./InView";
import { SIDE_NAME, SimBadge } from "./parts";

/** Cumulative xG after each shot: step points from 0′ to the end. */
export function xgSteps(data: MatchCentreData, side: Side): { minute: number; xg: number }[] {
  const pts = [{ minute: 0, xg: 0 }];
  let total = 0;
  for (const x of data.shots.filter((s) => s.side === side && s.result !== "own_goal").sort((a, b) => a.minute - b.minute)) {
    total += x.xg;
    pts.push({ minute: x.minute, xg: total });
  }
  pts.push({ minute: data.endMinute, xg: total });
  return pts;
}

export function XgRace({ data }: { data: MatchCentreData }) {
  const W = 440;
  const H = 230;
  const L = 30;
  const R = W - 50;
  const T = 14;
  const B = H - 26;
  const steps = { A: xgSteps(data, "A"), B: xgSteps(data, "B") };
  const max = Math.max(1, Math.ceil(Math.max(data.sides.A.xg, data.sides.B.xg)));
  const X = (m: number) => L + (m / data.endMinute) * (R - L);
  const Y = (v: number) => B - (v / max) * (B - T);
  const path = (pts: { minute: number; xg: number }[]) => {
    let d = `M ${X(0)} ${Y(0)}`;
    let prev = 0;
    for (const p of pts.slice(1)) {
      d += ` H ${X(p.minute)} V ${Y(p.xg)}`;
      prev = p.xg;
    }
    return d + ` V ${Y(prev)}`;
  };
  const at = (s: Side, minute: number) => [...steps[s]].reverse().find((p) => p.minute <= minute)?.xg ?? 0;
  const gridStep = max <= 4 ? 1 : 2;
  const grid = Array.from({ length: Math.floor(max / gridStep) + 1 }, (_, i) => i * gridStep);
  // End labels, nudged apart if they'd collide.
  let ya = Y(data.sides.A.xg);
  let yb = Y(data.sides.B.xg);
  if (Math.abs(ya - yb) < 16) {
    const mid = (ya + yb) / 2;
    ya = data.sides.A.xg >= data.sides.B.xg ? mid - 8 : mid + 8;
    yb = data.sides.A.xg >= data.sides.B.xg ? mid + 8 : mid - 8;
  }
  const leader = data.sides.A.xg === data.sides.B.xg ? null : data.sides.A.xg > data.sides.B.xg ? "A" : "B";
  return (
    <InView as="figure" className="panel mc-figure mc-xgrace">
      <figcaption>
        <div className="chart-title">xG race <SimBadge what="expected goals" /></div>
        <div className="chart-sub">Expected goals added up shot by shot. Dots are the real goals.</div>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mc-svg" role="img" aria-labelledby="mc-xg-sum">
        {grid.map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={Y(v)} y2={Y(v)} className="mc-grid" />
            <text x={L - 8} y={Y(v) + 4} textAnchor="end" className="mc-tick">{v}</text>
          </g>
        ))}
        {[0, 15, 30, 45, 60].filter((t) => t <= data.endMinute).map((t) => (
          <text key={t} x={X(t)} y={H - 6} textAnchor="middle" className="mc-tick">{t}′</text>
        ))}
        {(["B", "A"] as Side[]).map((s) => (
          <path key={s} d={path(steps[s])} pathLength={1} className={`xg-line xg-${s} draw`} />
        ))}
        {data.goals.filter((g) => !g.ownGoal).map((g, i) => (
          <circle key={g.eventId} cx={X(g.minute)} cy={Y(at(g.side, g.minute))} r="4.5" className={`xg-goal xg-goal-${g.side}`} style={{ "--i": i } as React.CSSProperties}>
            <title>{`${fmtMinute(g.minute)} ${playerName(g.scorerId)} (${SIDE_NAME[g.side]})`}</title>
          </circle>
        ))}
        <text x={R + 8} y={ya + 4} className={`xg-end xg-end-A`}>{data.sides.A.xg.toFixed(2)}</text>
        <text x={R + 8} y={yb + 4} className={`xg-end xg-end-B`}>{data.sides.B.xg.toFixed(2)}</text>
      </svg>
      <p id="mc-xg-sum" className="sr-only">
        {`Expected goals: White ${data.sides.A.xg.toFixed(2)} from ${data.sides.A.shots} shots, scored ${data.score.A}. Red ${data.sides.B.xg.toFixed(2)} from ${data.sides.B.shots} shots, scored ${data.score.B}.`}
      </p>
      <p className="small mc-note">
        {leader
          ? `${SIDE_NAME[leader]} made the better chances (${data.sides[leader].xg.toFixed(2)} xG to ${data.sides[leader === "A" ? "B" : "A"].xg.toFixed(2)})${
              data.winner && data.winner !== leader ? `, but ${SIDE_NAME[data.winner]} took theirs.` : "."
            }`
          : "Dead level on chances."}
        {data.winner && data.score[data.winner] - data.sides[data.winner].xg >= 2 && ` ${SIDE_NAME[data.winner]} scored ${(data.score[data.winner] - data.sides[data.winner].xg).toFixed(1)} more than their chances suggest.`}
      </p>
      <div className="legend" aria-hidden>
        <span><span className="swatch mc-sw-a" /> White</span>
        <span><span className="swatch mc-sw-b" /> Red</span>
      </div>
      <div className="chart-source">Source: simulated from the scorecard. Goal minutes are real where recorded.</div>
    </InView>
  );
}
