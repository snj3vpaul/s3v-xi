"use client";
/** /stats season chapter: cumulative goals/assists lines, a two-player comparison, attendance by week. */
import { useMemo, useState } from "react";
import { playerName } from "@/config/club";
import { shortDate } from "@/lib/format";
import type { SeasonPlayerTotals, SeasonSeries } from "@/lib/matchCentre/league";
import { InView } from "./InView";
import { SimBadge } from "./parts";

const LINE_COLORS = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--brick)", "var(--espresso)"];

function Lines({ series }: { series: SeasonSeries }) {
  const [metric, setMetric] = useState<"goals" | "assists">("goals");
  const top = useMemo(
    () =>
      [...series.cumulative]
        .filter((c) => (c[metric].at(-1) ?? 0) > 0)
        .sort((a, b) => (b[metric].at(-1) ?? 0) - (a[metric].at(-1) ?? 0) || playerName(a.playerId).localeCompare(playerName(b.playerId)))
        .slice(0, 6),
    [series, metric],
  );
  const n = series.weeks.length;
  const W = 820;
  const H = 280;
  const L = 30;
  const R = W - 110;
  const T = 12;
  const B = H - 28;
  const max = Math.max(1, ...top.map((c) => c[metric].at(-1) ?? 0));
  const X = (i: number) => (n <= 1 ? (L + R) / 2 : L + (i / (n - 1)) * (R - L));
  const Y = (v: number) => B - (v / max) * (B - T);
  const step = max <= 6 ? 1 : max <= 12 ? 2 : 5;
  // End labels, pushed apart so they don't overlap.
  const ends = top.map((c, i) => ({ id: c.playerId, y: Y(c[metric].at(-1) ?? 0), color: LINE_COLORS[i] })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  return (
    <InView as="figure" className="panel mc-figure">
      <figcaption>
        <div className="chart-title">The scoring race</div>
        <div className="chart-sub">Running totals after each Thursday, top six. Real, from the scorecards.</div>
      </figcaption>
      <div className="mc-controls" role="group" aria-label="Show">
        <button type="button" className="chip" aria-pressed={metric === "goals"} onClick={() => setMetric("goals")}>Goals</button>
        <button type="button" className="chip" aria-pressed={metric === "assists"} onClick={() => setMetric("assists")}>Assists</button>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mc-svg" role="img" aria-label={`Cumulative ${metric}: ${top.map((c) => `${playerName(c.playerId)} ${c[metric].at(-1)}`).join(", ")}.`}>
        {Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step).map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={Y(v)} y2={Y(v)} className="mc-grid" />
            <text x={L - 8} y={Y(v) + 4} textAnchor="end" className="mc-tick">{v}</text>
          </g>
        ))}
        {series.weeks.map((w, i) => (
          <text key={w.matchId} x={X(i)} y={H - 6} textAnchor="middle" className="mc-tick">{shortDate(w.date)}</text>
        ))}
        {top.map((c, i) => (
          <g key={`${metric}-${c.playerId}`}>
            <polyline points={c[metric].map((v, j) => `${X(j)},${Y(v)}`).join(" ")} pathLength={1} fill="none" stroke={LINE_COLORS[i]} strokeWidth="2.4" strokeLinejoin="round" className="draw" />
            {c[metric].map((v, j) => (
              <circle key={j} cx={X(j)} cy={Y(v)} r="3.2" fill={LINE_COLORS[i]}>
                <title>{`${playerName(c.playerId)}: ${v} after ${shortDate(series.weeks[j].date)}`}</title>
              </circle>
            ))}
          </g>
        ))}
        {ends.map((e) => (
          <text key={e.id} x={R + 8} y={e.y + 4} className="mc-tick" style={{ fill: e.color, fontWeight: 600 }}>
            {playerName(e.id)} {top.find((c) => c.playerId === e.id)![metric].at(-1)}
          </text>
        ))}
      </svg>
      <details className="table-view">
        <summary>View as table</summary>
        <div className="table-wrap" style={{ marginTop: "0.5rem" }}>
          <table>
            <thead><tr><th>Player</th>{series.weeks.map((w) => <th key={w.matchId} className="r">{shortDate(w.date)}</th>)}</tr></thead>
            <tbody>{top.map((c) => <tr key={c.playerId}><td>{playerName(c.playerId)}</td>{c[metric].map((v, j) => <td key={j} className="r num">{v}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </InView>
  );
}

const COMPARE: { key: keyof SeasonPlayerTotals; label: string; sim?: boolean; per?: boolean }[] = [
  { key: "apps", label: "Games" },
  { key: "points", label: "Points" },
  { key: "goals", label: "Goals" },
  { key: "assists", label: "Assists" },
  { key: "motm", label: "MOTM" },
  { key: "wins", label: "Wins" },
  { key: "avgRating", label: "Avg rating", sim: true },
  { key: "shots", label: "Shots", sim: true },
  { key: "saves", label: "Saves", sim: true },
];

function Compare({ totals }: { totals: SeasonPlayerTotals[] }) {
  const sorted = useMemo(() => [...totals].sort((a, b) => playerName(a.playerId).localeCompare(playerName(b.playerId))), [totals]);
  const [a, setA] = useState(totals[0]?.playerId ?? "");
  const [b, setB] = useState(totals[1]?.playerId ?? "");
  const pa = totals.find((t) => t.playerId === a);
  const pb = totals.find((t) => t.playerId === b);
  const pick = (v: string, set: (v: string) => void, label: string) => (
    <label className="stack" style={{ gap: "0.25rem" }}>
      <span className="label">{label}</span>
      <select value={v} onChange={(e) => set(e.target.value)} className="mc-select">
        {sorted.map((t) => <option key={t.playerId} value={t.playerId}>{playerName(t.playerId)}</option>)}
      </select>
    </label>
  );
  return (
    <InView className="panel mc-figure">
      <div className="chart-title">Head to head: two players</div>
      <div className="chart-sub">Season totals. Rating, shots and saves are simulated; the rest is real.</div>
      <div className="mc-compare-pick">
        {pick(a, setA, "Player one")}
        <span className="muted" aria-hidden>v</span>
        {pick(b, setB, "Player two")}
      </div>
      {pa && pb && (
        <dl className="mc-bfly" aria-live="polite">
          {COMPARE.map((r, i) => {
            const va = pa[r.key] as number;
            const vb = pb[r.key] as number;
            const max = Math.max(va, vb, 1e-9);
            return (
              <div key={r.key} className="mc-bfly-row" style={{ "--i": i } as React.CSSProperties}>
                <dt>{r.label} {r.sim && <SimBadge what={r.label} />}</dt>
                <dd aria-label={`${r.label}: ${playerName(a)} ${va}, ${playerName(b)} ${vb}`}>
                  <b className="num">{va}</b>
                  <span className="mc-bfly-track mc-bfly-a"><span style={{ width: `${(va / max) * 100}%`, background: va >= vb ? "var(--forest-ui)" : "var(--taupe)" }} /></span>
                  <span className="mc-bfly-track mc-bfly-b"><span style={{ width: `${(vb / max) * 100}%`, background: vb >= va ? "var(--forest-ui)" : "var(--taupe)" }} /></span>
                  <b className="num r">{vb}</b>
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </InView>
  );
}

function Attendance({ series }: { series: SeasonSeries }) {
  const max = Math.max(1, ...series.weeks.map((w) => w.attendance));
  const avg = series.weeks.reduce((s, w) => s + w.attendance, 0) / Math.max(1, series.weeks.length);
  return (
    <InView as="figure" className="panel mc-figure">
      <figcaption>
        <div className="chart-title">Who turned up</div>
        <div className="chart-sub">Players on the team sheet each Thursday. Average {avg.toFixed(1)}.</div>
      </figcaption>
      <ol className="mc-attend" aria-label="Attendance by week">
        {series.weeks.map((w, i) => (
          <li key={w.matchId} style={{ "--i": i } as React.CSSProperties}>
            <b className="num">{w.attendance}</b>
            <span className="mc-attend-bar"><span style={{ height: `${(w.attendance / max) * 100}%` }} /></span>
            <span className="mc-tick-html">{shortDate(w.date)}</span>
          </li>
        ))}
      </ol>
    </InView>
  );
}

export function SeasonCentre({ series }: { series: SeasonSeries }) {
  return (
    <section className="mc-chapter match-centre" id="season-centre" aria-labelledby="season-centre-title">
      <header className="mc-chapter-head">
        <p className="kicker"><b>Season so far</b></p>
        <h2 id="season-centre-title">Goals, games <em>and grudges.</em></h2>
        <p className="lede">The running totals, any two players side by side, and who keeps turning up.</p>
      </header>
      <Lines series={series} />
      <div className="mc-h2h-grid">
        <Compare totals={series.totals} />
        <Attendance series={series} />
      </div>
    </section>
  );
}
