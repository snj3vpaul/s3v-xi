"use client";
/** Chapter 02: FotMob/Understat-style shot map on an indoor pitch. Dot size = xG, filled = goal. */
import { useMemo, useState } from "react";
import { playerName } from "@/config/club";
import { fmtMinute } from "@/lib/league/matchClock";
import type { Side } from "@/lib/league/types";
import { PITCH, type McShot } from "@/lib/matchCentre/types";
import { InView } from "./InView";
import { SIDE_NAME, SimBadge } from "./parts";

const S = 15;
const PAD = 14;
const W = PITCH.length * S + PAD * 2;
const H = PITCH.width * S + PAD * 2;

const RESULT_LABEL: Record<McShot["result"], string> = {
  goal: "goal",
  saved: "saved",
  woodwork: "on target, not saved (post, bar or line)",
  off: "off target",
  blocked: "blocked",
  own_goal: "own goal",
};

/** Screen position: White attacks right, Red attacks left. */
function pos(x: McShot) {
  const fx = x.side === "A" ? x.x : PITCH.length - x.x;
  const fy = x.side === "A" ? x.y : PITCH.width - x.y;
  return { cx: PAD + fx * S, cy: PAD + fy * S };
}
const radius = (xg: number) => 3.5 + Math.sqrt(xg) * 16;

function describe(x: McShot) {
  const who = x.shooterId ? playerName(x.shooterId) : "Unknown";
  return `${SIDE_NAME[x.side]}, ${fmtMinute(x.minute)}, ${who}${x.result === "own_goal" ? "" : `, xG ${x.xg.toFixed(2)}`}, ${RESULT_LABEL[x.result]}${x.assistId ? `, assist ${playerName(x.assistId)}` : ""}${x.source === "sim" ? " (simulated shot)" : x.source === "log" ? " (logged live)" : ""}`;
}

export function ShotMap({ shots, xg }: { shots: McShot[]; xg: Record<Side, number> }) {
  const [side, setSide] = useState<"all" | Side>("all");
  const [goalsOnly, setGoalsOnly] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const shown = useMemo(
    () =>
      shots
        .filter((x) => (side === "all" || x.side === side) && (!goalsOnly || x.result === "goal" || x.result === "own_goal"))
        // Big chances drawn last so small ones aren't hidden underneath.
        .sort((a, b) => (a.result === "goal" ? 1 : 0) - (b.result === "goal" ? 1 : 0) || b.xg - a.xg),
    [shots, side, goalsOnly],
  );
  const act = shots.find((x) => x.id === active) ?? null;
  const count = (s: Side) => shots.filter((x) => x.side === s && x.result !== "own_goal").length;
  const goals = (s: Side) => shots.filter((x) => x.side === s && (x.result === "goal" || x.result === "own_goal")).length;

  return (
    <InView as="figure" className="panel mc-figure mc-shotmap">
      <figcaption>
        <div className="chart-title">Shot map <SimBadge what="shot positions, xG and non-goal shots" /></div>
        <div className="chart-sub">Every real goal is here, at its real minute. Where it was hit from, and every other shot, is simulated. Bigger dot, better chance.</div>
      </figcaption>
      <div className="mc-controls" role="group" aria-label="Filter shots">
        {(["all", "A", "B"] as const).map((s) => (
          <button key={s} type="button" className="chip" aria-pressed={side === s} onClick={() => setSide(s)}>
            {s === "all" ? "Both" : SIDE_NAME[s]}
          </button>
        ))}
        <button type="button" className="chip" aria-pressed={goalsOnly} onClick={() => setGoalsOnly((v) => !v)}>Goals only</button>
      </div>
      <div className="mc-pitch-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="mc-svg mc-pitch" role="img" aria-labelledby="mc-shotmap-sum" onMouseLeave={() => setActive(null)}>
          <rect x={PAD} y={PAD} width={PITCH.length * S} height={PITCH.width * S} rx="6" className="pitch-surface" />
          <line x1={W / 2} x2={W / 2} y1={PAD} y2={H - PAD} className="pitch-line" />
          <circle cx={W / 2} cy={H / 2} r={3 * S} className="pitch-line" />
          {[0, 1].map((end) => {
            const gx = end ? W - PAD : PAD;
            const dir = end ? -1 : 1;
            const r = PITCH.boxDepth * S;
            const cy = H / 2;
            return (
              <g key={end}>
                <path d={`M ${gx} ${cy - r} A ${r} ${r} 0 0 ${end ? 0 : 1} ${gx} ${cy + r}`} className="pitch-line" />
                <circle cx={gx + dir * PITCH.boxDepth * S} cy={cy} r="2.5" className="pitch-spot" />
                <rect x={end ? gx : gx - 8} y={cy - (PITCH.goalWidth / 2) * S} width="8" height={PITCH.goalWidth * S} className="pitch-goal" />
              </g>
            );
          })}
          <text x={PAD + 8} y={PAD + 16} className="mc-tick">← Red attack</text>
          <text x={W - PAD - 8} y={PAD + 16} textAnchor="end" className="mc-tick">White attack →</text>
          {shown.map((x, i) => {
            const { cx, cy } = pos(x);
            const r = radius(x.xg);
            const cls = `shot shot-${x.side} shot-${x.result}${active === x.id ? " is-active" : ""}`;
            const common = {
              className: cls,
              tabIndex: 0,
              "aria-label": describe(x),
              onMouseEnter: () => setActive(x.id),
              onFocus: () => setActive(x.id),
              onBlur: () => setActive(null),
              onClick: () => setActive(x.id),
              style: { "--i": i } as React.CSSProperties,
            };
            return x.result === "own_goal" ? (
              <rect key={x.id} x={cx - 7} y={cy - 7} width="14" height="14" rx="2" {...common} />
            ) : (
              <circle key={x.id} cx={cx} cy={cy} r={r} {...common} />
            );
          })}
        </svg>
        {act && (
          <div
            className="mc-tooltip"
            role="status"
            style={{ left: `${(pos(act).cx / W) * 100}%`, top: `${(pos(act).cy / H) * 100}%` }}
          >
            <b>{act.shooterId ? playerName(act.shooterId) : "Unknown"}</b> {fmtMinute(act.minute)}
            <br />
            {RESULT_LABEL[act.result]}
            {act.result !== "own_goal" && <> · xG {act.xg.toFixed(2)}</>}
            {act.assistId && <><br />assist {playerName(act.assistId)}</>}
            <br />
            <span className="muted">{act.source === "scorecard" ? "Real goal, simulated position" : act.source === "log" ? "Logged live, simulated position" : "Simulated shot"}</span>
          </div>
        )}
      </div>
      <p id="mc-shotmap-sum" className="sr-only">
        {`Shot map. White ${count("A")} shots, ${goals("A")} goals, ${xg.A.toFixed(2)} expected goals. Red ${count("B")} shots, ${goals("B")} goals, ${xg.B.toFixed(2)} expected goals. Use Tab to step through the shots.`}
      </p>
      <div className="legend" aria-hidden>
        <span><svg width="14" height="14"><circle cx="7" cy="7" r="5.5" className="shot shot-A shot-goal" /></svg> White goal</span>
        <span><svg width="14" height="14"><circle cx="7" cy="7" r="5.5" className="shot shot-B shot-goal" /></svg> Red goal</span>
        <span><svg width="14" height="14"><circle cx="7" cy="7" r="5.5" className="shot shot-A shot-saved" /></svg> On target</span>
        <span><svg width="14" height="14"><circle cx="7" cy="7" r="5.5" className="shot shot-A shot-off" /></svg> Off target or blocked</span>
        <span><svg width="14" height="14"><rect x="1.5" y="1.5" width="11" height="11" rx="2" className="shot shot-B shot-own_goal" /></svg> Own goal</span>
      </div>
      <details className="table-view">
        <summary>View as table</summary>
        <div className="table-wrap" style={{ marginTop: "0.5rem" }}>
          <table>
            <thead><tr><th>Min</th><th>Team</th><th>Player</th><th>Result</th><th className="r">xG</th><th>Source</th></tr></thead>
            <tbody>
              {[...shots].sort((a, b) => a.minute - b.minute).map((x) => (
                <tr key={x.id}>
                  <td className="num">{fmtMinute(x.minute)}</td>
                  <td>{SIDE_NAME[x.side]}</td>
                  <td>{x.shooterId ? playerName(x.shooterId) : "–"}</td>
                  <td>{RESULT_LABEL[x.result]}</td>
                  <td className="r num">{x.result === "own_goal" ? "–" : x.xg.toFixed(2)}</td>
                  <td className="small">{x.source === "scorecard" ? "Scorecard" : x.source === "log" ? "Live log" : "Simulated"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <div className="chart-source">Source: goals from the scorecard, misses from the live shot log, the rest simulated.</div>
    </InView>
  );
}
