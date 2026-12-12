import { Icon } from "@/components/Icon";
/** Chapter 01 – The Story: score header, scorers with minutes, Sofascore-style momentum. */
import { playerName } from "@/config/club";
import { fmtMinute } from "@/lib/league/matchClock";
import type { Side } from "@/lib/league/types";
import { GOAL_STYLE_LABEL } from "@/lib/scoring/rules";
import { FULL_TIME, type MatchCentreData, type McGoal } from "@/lib/matchCentre/types";
import { InView } from "./InView";
import { SIDE_NAME, SideMark, SimBadge } from "./parts";

function minuteLabel(g: McGoal) {
  return g.minuteSource === "sim" ? `~${fmtMinute(g.minute)}` : fmtMinute(g.minute);
}

/** Group a side's goals by scorer, in order of their first goal. */
function scorers(goals: McGoal[], side: Side) {
  const by = new Map<string, McGoal[]>();
  for (const g of goals.filter((x) => x.side === side)) {
    const key = g.ownGoal ? `og:${g.scorerId}` : g.scorerId;
    by.set(key, [...(by.get(key) ?? []), g]);
  }
  return [...by.values()];
}

export function ScoreHeader({ data, motm }: { data: MatchCentreData; motm: Partial<Record<Side, string | null>> }) {
  const anySim = data.goals.some((g) => g.minuteSource === "sim");
  return (
    <div className="mc-score panel">
      <div className="mc-score-line" aria-label={`Full time: White ${data.score.A}, Red ${data.score.B}`}>
        <span className="mc-score-team"><SideMark side="A" /> White</span>
        <span className="mc-score-num num">{data.score.A}</span>
        <span className="mc-score-dash" aria-hidden>–</span>
        <span className="mc-score-num num">{data.score.B}</span>
        <span className="mc-score-team mc-score-team-b">Red <SideMark side="B" /></span>
      </div>
      <p className="mc-score-ft">Full time · {data.winner ? `${SIDE_NAME[data.winner]} win` : "Draw"}</p>
      <div className="mc-scorers">
        {(["A", "B"] as Side[]).map((s) => (
          <ul key={s} className={`mc-scorer-list mc-scorer-${s}`} aria-label={`${SIDE_NAME[s]} goals`}>
            {scorers(data.goals, s).map((gs) => (
              <li key={gs[0].eventId}>
                <span className="mc-scorer-name">
                  {playerName(gs[0].scorerId)}
                  {gs[0].ownGoal && <span className="muted"> (own goal)</span>}
                  {motm[s] === gs[0].scorerId && !gs[0].ownGoal && <span className="mc-motm" title="Man of the Match"> <Icon name="star" /></span>}
                </span>{" "}
                <span className="mc-scorer-mins num">{gs.map(minuteLabel).join(", ")}</span>
                <span className="mc-scorer-assists small muted">
                  {gs
                    .map((g) => [g.style && GOAL_STYLE_LABEL[g.style].toLowerCase(), g.assistId && `assist ${playerName(g.assistId)}`].filter(Boolean).join(", "))
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </li>
            ))}
            {!data.goals.some((g) => g.side === s) && <li className="muted">No goals</li>}
          </ul>
        ))}
      </div>
      {(motm.A || motm.B) && (
        <p className="small mc-score-motm">
          <b>Man of the Match:</b> {[motm.A && `${playerName(motm.A)} (White)`, motm.B && `${playerName(motm.B)} (Red)`].filter(Boolean).join(" and ")}
        </p>
      )}
      {anySim && (
        <p className="small muted">
          ~ minute not recorded, placed between the goals either side of it <SimBadge what="goal minutes marked ~" />
        </p>
      )}
    </div>
  );
}

/** Stretches where one side was on top, for the text summary. */
export function momentumSpells(momentum: number[], threshold = 0.35): { side: Side; from: number; to: number; peak: number }[] {
  const out: { side: Side; from: number; to: number; peak: number }[] = [];
  let cur: { side: Side; from: number; to: number; peak: number } | null = null;
  momentum.forEach((v, i) => {
    const side: Side | null = v >= threshold ? "A" : v <= -threshold ? "B" : null;
    if (side && cur?.side === side) {
      cur.to = i + 1;
      cur.peak = Math.max(cur.peak, Math.abs(v));
    } else {
      if (cur) out.push(cur);
      cur = side ? { side, from: i + 1, to: i + 1, peak: Math.abs(v) } : null;
    }
  });
  if (cur) out.push(cur);
  return out.filter((s) => s.to - s.from >= 2);
}

export function momentumText(data: MatchCentreData): string {
  const spells = momentumSpells(data.momentum);
  const best = (s: Side) =>
    spells
      .filter((x) => x.side === s)
      .sort((a, b) => b.to - b.from - (a.to - a.from) || b.peak - a.peak)
      .slice(0, 2)
      .sort((a, b) => a.from - b.from)
      .map((x) => `minutes ${x.from}–${x.to}`);
  const part = (s: Side) => (best(s).length ? `${SIDE_NAME[s]} were on top in ${best(s).join(" and ")}` : `${SIDE_NAME[s]} never had a long spell on top`);
  const goals = data.goals.map((g) => `${SIDE_NAME[g.side]} ${fmtMinute(g.minute)}`).join(", ");
  return `${part("A")}. ${part("B")}.${goals ? ` Goals: ${goals}.` : ""}`;
}

export function MomentumGraph({ data }: { data: MatchCentreData }) {
  const end = data.endMinute;
  // Bars in a 0..end × −1..1 box stretched to the panel; labels and goal balls are HTML so they stay readable.
  const left = (minute: number) => `${((minute - 0.5) / end) * 100}%`;
  const ticks = [15, 30, 45].filter((t) => t < end);
  return (
    <InView as="figure" className="panel mc-figure mc-momentum">
      <figcaption>
        <div className="chart-title">Momentum <SimBadge what="momentum" /></div>
        <div className="chart-sub">Attacking pressure minute by minute. White above the line, Red below. Balls mark the real goals.</div>
      </figcaption>
      <div className="mo-plot">
        {ticks.map((t) => <span key={t} className="mo-gridline" style={{ left: `${(t / end) * 100}%` }} aria-hidden />)}
        <svg viewBox={`0 -1 ${end} 2`} preserveAspectRatio="none" className="mo-svg" role="img" aria-labelledby="mc-momentum-sum">
          <line x1="0" x2={end} y1="0" y2="0" className="mo-mid" />
          {data.momentum.map((v, i) => {
            const h = Math.abs(v) * 0.96;
            if (h < 0.01) return null;
            return (
              <rect
                key={i}
                x={i + 0.14}
                y={v > 0 ? -h : 0}
                width={0.72}
                height={h}
                className={`mo-bar mo-${v > 0 ? "a" : "b"}`}
                style={{ "--i": i } as React.CSSProperties}
              />
            );
          })}
        </svg>
        {data.goals.map((g, i) => (
          <span
            key={g.eventId}
            className={`mo-goal mo-goal-${g.side}`}
            style={{ left: left(g.minute), "--i": i } as React.CSSProperties}
            title={`${fmtMinute(g.minute)} ${SIDE_NAME[g.side]} goal, ${playerName(g.scorerId)}${g.ownGoal ? " (own goal)" : ""}`}
            aria-hidden
          />
        ))}
      </div>
      <div className="mo-axis" aria-hidden>
        <span style={{ left: 0 }}>0′</span>
        {ticks.map((t) => <span key={t} style={{ left: `${(t / end) * 100}%` }}>{t}′</span>)}
        <span style={{ left: "100%" }}>{fmtMinute(end)}</span>
      </div>
      <p id="mc-momentum-sum" className="sr-only">{`Momentum chart. ${momentumText(data)}`}</p>
      <div className="legend" aria-hidden>
        <span><span className="swatch mc-sw-a" /> White pressure</span>
        <span><span className="swatch mc-sw-b" /> Red pressure</span>
        <span><span className="mo-goal mo-goal-A" style={{ position: "static", margin: 0 }} /> Goal</span>
      </div>
      <div className="chart-source">Source: goals from the scorecard; pressure simulated from it.</div>
    </InView>
  );
}
