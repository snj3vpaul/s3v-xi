"use client";

import { Icon } from "@/components/Icon";
/** Chapter 03: WhoScored-style rated line-ups; tap a player for an Opta-style radar and a heat map. */
import { useState } from "react";
import { isDropIn, playerName, POSITIONS } from "@/config/club";
import type { Side } from "@/lib/league/types";
import { HEAT_COLS, HEAT_ROWS, type MatchCentreData, type McPlayer, type Radar } from "@/lib/matchCentre/types";
import { InView } from "./InView";
import { Rating, RealBadge, SIDE_NAME, SimBadge, SideMark } from "./parts";

const AXES: { key: keyof Radar; label: string }[] = [
  { key: "shooting", label: "Shooting" },
  { key: "passing", label: "Passing" },
  { key: "defending", label: "Defending" },
  { key: "workRate", label: "Work rate" },
  { key: "keeping", label: "Keeping" },
];

function RadarChart({ p }: { p: McPlayer }) {
  const size = 220;
  const c = size / 2;
  const R = 78;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length;
    return [c + Math.cos(a) * R * (v / 100), c + Math.sin(a) * R * (v / 100)] as const;
  };
  const poly = (v: (i: number) => number) => AXES.map((_, i) => pt(i, v(i)).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mc-svg mc-radar" role="img" aria-label={`${playerName(p.playerId)} radar: ${AXES.map((a) => `${a.label} ${p.radar[a.key]}`).join(", ")} out of 100.`}>
      {[25, 50, 75, 100].map((ring) => <polygon key={ring} points={poly(() => ring)} className="radar-ring" />)}
      {AXES.map((a, i) => {
        const [x, y] = pt(i, 100);
        const [lx, ly] = pt(i, 128);
        return (
          <g key={a.key}>
            <line x1={c} y1={c} x2={x} y2={y} className="radar-ring" />
            <text x={lx} y={ly + 4} textAnchor="middle" className="mc-tick">{a.label}</text>
          </g>
        );
      })}
      <polygon key={p.playerId} points={poly((i) => Math.max(4, p.radar[AXES[i].key]))} className={`radar-shape radar-${p.side}`} />
    </svg>
  );
}

function HeatMap({ p }: { p: McPlayer }) {
  const S = 9;
  const W = 40 * S;
  const H = 20 * S;
  const cw = W / HEAT_COLS;
  const ch = H / HEAT_ROWS;
  // Red attacks left on the page, so mirror their grid.
  const cell = (row: number, col: number) => (p.side === "A" ? p.heat[row * HEAT_COLS + col] : p.heat[(HEAT_ROWS - 1 - row) * HEAT_COLS + (HEAT_COLS - 1 - col)]);
  const hot = p.heat.indexOf(Math.max(...p.heat));
  const third = ["own third", "middle", "final third"][Math.min(2, Math.floor(((hot % HEAT_COLS) / HEAT_COLS) * 3))];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mc-svg mc-heat" role="img" aria-label={`${playerName(p.playerId)} heat map: busiest in the ${third}, attacking ${p.side === "A" ? "right" : "left"}.`}>
      <rect width={W} height={H} rx="5" className="pitch-surface" />
      {Array.from({ length: HEAT_ROWS }, (_, r) =>
        Array.from({ length: HEAT_COLS }, (_, c) => (
          <rect key={`${r}-${c}`} x={c * cw + 1} y={r * ch + 1} width={cw - 2} height={ch - 2} rx="3" className={`heat-${p.side}`} style={{ opacity: 0.05 + Math.pow(cell(r, c), 1.8) * 0.85 }} />
        )),
      )}
      <line x1={W / 2} x2={W / 2} y1={0} y2={H} className="pitch-line" />
      <circle cx={W / 2} cy={H / 2} r={3 * S} className="pitch-line" />
      <text x={p.side === "A" ? W - 8 : 8} y={H - 8} textAnchor={p.side === "A" ? "end" : "start"} className="mc-tick">{p.side === "A" ? "attacking →" : "← attacking"}</text>
    </svg>
  );
}

function Detail({ p, real }: { p: McPlayer; real: MatchCentreData["real"]["players"][string] | undefined }) {
  const row = (label: string, v: React.ReactNode, isReal: boolean) => (
    <div className="mc-stat">
      <dt>{label}</dt>
      <dd className="num">{v}{isReal && <span className="mc-real-dot" title="Recorded" aria-label="recorded" />}</dd>
    </div>
  );
  return (
    <div className="mc-player-detail" aria-live="polite">
      <div className="row spread">
        <h4 className="mc-player-name">
          <SideMark side={p.side} /> {playerName(p.playerId)}
          {isDropIn(p.playerId) && <span className="mc-dropin">drop-in</span>}
          {p.motm && <span className="mc-motm"> <Icon name="star" /> MOTM</span>}
        </h4>
        <Rating v={p.rating} size="lg" />
      </div>
      <p className="small muted" style={{ margin: "0.2rem 0 0" }}>{p.position} · {SIDE_NAME[p.side]} · rating, radar and heat map simulated <SimBadge what="player rating, radar and heat map" /></p>
      <div className="mc-player-grid">
        <div>
          <dl className="mc-stats">
            {row("Goals", p.goals, true)}
            {row("Assists", p.assists, true)}
            {row("Points", p.realPoints, true)}
            {row("Shots", `${p.shots} (${p.onTarget} on target)`, !!real?.shots)}
            {row("xG", p.xg.toFixed(2), false)}
            {row("Passes", p.passes, false)}
            {row("Tackles", p.tackles, false)}
            {row("In goal", p.keeperMinutes ? `${p.keeperMinutes} min` : "–", false)}
            {row("Saves", p.saves, !!real?.saves)}
          </dl>
          <p className="small muted" style={{ margin: "0.5rem 0 0" }}><span className="mc-real-dot" aria-hidden /> = from the scorecard or entered by an admin; everything else simulated.</p>
        </div>
        <RadarChart p={p} />
        <div>
          <p className="label" style={{ margin: "0 0 0.35rem" }}>Heat map</p>
          <HeatMap p={p} />
        </div>
      </div>
    </div>
  );
}

export function Players({ data }: { data: MatchCentreData }) {
  const first = data.players.find((p) => p.side === "A" && p.motm) ?? [...data.players].sort((a, b) => b.rating - a.rating)[0];
  const [sel, setSel] = useState<string | null>(first?.playerId ?? null);
  const p = data.players.find((x) => x.playerId === sel) ?? null;
  const side = (s: Side) => (
    <div className={`mc-lineup mc-lineup-${s}`} aria-label={`${SIDE_NAME[s]} ratings`}>
      <p className="mc-lineup-head"><SideMark side={s} /> {SIDE_NAME[s]} <span className="muted">avg {(data.players.filter((x) => x.side === s).reduce((a, x) => a + x.rating, 0) / Math.max(1, data.players.filter((x) => x.side === s).length)).toFixed(1)}</span></p>
      <div className="mc-lineup-pitch">
        {(s === "A" ? POSITIONS : [...POSITIONS].reverse()).map((pos) => (
          <ul key={pos} className="mc-lineup-col" aria-label={pos}>
            {data.players
              .filter((x) => x.side === s && x.position === pos)
              .sort((a, b) => b.rating - a.rating)
              .map((x, i) => (
                <li key={x.playerId} style={{ "--i": i } as React.CSSProperties}>
                  <button type="button" className="mc-chip" aria-pressed={sel === x.playerId} onClick={() => setSel(x.playerId)}>
                    <Rating v={x.rating} size="sm" />
                    <span className="mc-chip-name">{playerName(x.playerId)}{x.motm && <span className="mc-motm" aria-label="Man of the Match"> ★</span>}</span>
                  </button>
                </li>
              ))}
          </ul>
        ))}
      </div>
    </div>
  );
  return (
    <InView className="panel mc-figure mc-players">
      <div className="chart-title">Ratings <SimBadge what="player ratings" /></div>
      <div className="chart-sub">1 to 10, built mostly from real points (goals, assists, MOTM, result) plus simulated involvement. The Man of the Match always tops their side. Tap a player.</div>
      <div className="mc-lineups">
        {side("A")}
        {side("B")}
      </div>
      <div className="mc-rating-key small" aria-hidden>
        <Rating v={9.2} size="sm" /> 9+ <Rating v={8.2} size="sm" /> 8+ <Rating v={7.2} size="sm" /> 7+ <Rating v={6.2} size="sm" /> 6+ <Rating v={5.2} size="sm" /> under 6
      </div>
      {p && <Detail p={p} real={data.real.players[p.playerId]} />}
      {Object.keys(data.real.players).length > 0 && (
        <p className="small" style={{ marginBottom: 0 }}><RealBadge /> Some shots or saves were entered by an admin.</p>
      )}
    </InView>
  );
}
