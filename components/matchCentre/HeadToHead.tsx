/** Chapter 04 – Head to Head: White vs Red butterfly bars and the all-time record. */
import Link from "next/link";
import { fmtDate } from "@/lib/format";
import type { HeadToHead as H2H } from "@/lib/matchCentre/league";
import type { MatchCentreData, SideField } from "@/lib/matchCentre/types";
import { InView } from "./InView";
import { RealBadge, SimBadge } from "./parts";

const ROWS: { key: SideField; label: string; fmt?: (v: number) => string }[] = [
  { key: "possession", label: "Possession", fmt: (v) => `${v}%` },
  { key: "shots", label: "Shots" },
  { key: "onTarget", label: "On target" },
  { key: "xg", label: "xG", fmt: (v) => v.toFixed(2) },
  { key: "saves", label: "Saves" },
  { key: "tackles", label: "Tackles" },
  { key: "passes", label: "Passes" },
];

export function Butterfly({ data }: { data: MatchCentreData }) {
  const realBoth = (k: SideField) => !!data.real.sides.A[k] && !!data.real.sides.B[k];
  const realAny = (k: SideField) => !!data.real.sides.A[k] || !!data.real.sides.B[k];
  return (
    <InView as="figure" className="panel mc-figure mc-butterfly">
      <figcaption>
        <div className="chart-title">White v Red, side by side</div>
        <div className="chart-sub">Longer bar, more of it. Rows marked simulated weren&apos;t counted on the night.</div>
      </figcaption>
      <div className="mc-bfly-head" aria-hidden>
        <span><span className="bib bib-A" /> White</span>
        <span>Red <span className="bib bib-B" /></span>
      </div>
      <dl className="mc-bfly">
        {ROWS.map((r, i) => {
          const a = data.sides.A[r.key];
          const b = data.sides.B[r.key];
          const max = Math.max(a, b, 1e-9);
          const fmt = r.fmt ?? ((v: number) => String(v));
          return (
            <div key={r.key} className="mc-bfly-row" style={{ "--i": i } as React.CSSProperties}>
              <dt>
                {r.label}{" "}
                {realBoth(r.key) ? <RealBadge /> : realAny(r.key) ? <><RealBadge /> <SimBadge what={`${r.label}, one side`} /></> : <SimBadge what={r.label} />}
              </dt>
              <dd aria-label={`${r.label}: White ${fmt(a)}, Red ${fmt(b)}`}>
                <b className="num">{fmt(a)}</b>
                <span className="mc-bfly-track mc-bfly-a"><span style={{ width: `${(a / max) * 100}%` }} /></span>
                <span className="mc-bfly-track mc-bfly-b"><span style={{ width: `${(b / max) * 100}%` }} /></span>
                <b className="num r">{fmt(b)}</b>
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="chart-source">Source: simulated from the scorecard unless marked Recorded.</div>
    </InView>
  );
}

export function AllTime({ h2h, title = "All-time White v Red" }: { h2h: H2H; title?: string }) {
  const total = Math.max(1, h2h.played);
  return (
    <InView className="panel mc-figure mc-alltime">
      <div className="chart-title">{title}</div>
      <div className="chart-sub">Every result with a scorecard. Real.</div>
      {h2h.played ? (
        <>
          <div className="mc-record" role="img" aria-label={`${h2h.played} played: White ${h2h.whiteWins} wins, ${h2h.draws} draws, Red ${h2h.redWins} wins. Goals White ${h2h.whiteGoals}, Red ${h2h.redGoals}.`}>
            <div className="mc-record-nums">
              <div><b className="num">{h2h.whiteWins}</b><span>White wins</span></div>
              <div><b className="num">{h2h.draws}</b><span>Draws</span></div>
              <div><b className="num">{h2h.redWins}</b><span>Red wins</span></div>
            </div>
            <div className="mc-record-bar" aria-hidden>
              <span className="w" style={{ flex: h2h.whiteWins / total }} />
              <span className="d" style={{ flex: h2h.draws / total }} />
              <span className="r" style={{ flex: h2h.redWins / total }} />
            </div>
            <p className="small muted" style={{ margin: "0.4rem 0 0" }}>Goals: White {h2h.whiteGoals}, Red {h2h.redGoals} in {h2h.played} {h2h.played === 1 ? "game" : "games"}.</p>
          </div>
          <ul className="mc-recent">
            {h2h.recent.map((r) => (
              <li key={r.matchId}>
                <Link href={`/matches/${r.matchId}`}>{fmtDate(r.date)}</Link>
                <span className="num">White {r.score.A}–{r.score.B} Red</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="muted">No results yet. This one starts the record.</p>
      )}
    </InView>
  );
}
