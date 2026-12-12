import { Delta } from "@/components/Icon";
import { playerName, type Position } from "@/config/club";
import type { FormRating } from "@/lib/league/ratingForm";
import type { Duo, Fact, Impact, Mover, SquadPulse as Pulse } from "@/lib/league/squadPulse";
import { shortDate } from "@/lib/format";

/**
 * "Squad pulse": the week's story told with playful charts (in the spirit of
 * Information is Beautiful): a balloon race of rating changes, packed bubbles
 * of season impact, an arc diagram of who sets up whom, and a strip of awards.
 * Pure SVG, server-rendered; every mark links to that player's card.
 */
const POS_FILL: Record<Position, string> = { DEF: "#5f8fb3", CM: "#8ec2e6", CAM: "#b7c3ce", ATT: "#f0ad3c" };
const POS_ORDER: Position[] = ["DEF", "CM", "CAM", "ATT"];
const pts = (n: number) => `${n} ${Math.abs(n) === 1 ? "pt" : "pts"}`;

export function SquadPulse({ pulse, squad }: { pulse: Pulse; squad: readonly FormRating[] }) {
  if (!pulse.latest) {
    return (
      <section id="pulse" className="pulse panel stack" aria-labelledby="pulse-h">
        <h2 id="pulse-h">Squad pulse</h2>
        <p className="muted" style={{ margin: 0 }}>
          The cards start moving once the first scoresheet is in.
        </p>
      </section>
    );
  }
  return (
    <section id="pulse" className="pulse stack-lg" aria-labelledby="pulse-h">
      <header className="stack" style={{ gap: "0.3rem" }}>
        <h2 id="pulse-h">Squad pulse</h2>
        <p className="muted" style={{ margin: 0 }}>
          GW{pulse.latest.gw} · {shortDate(pulse.latest.date)} · {pulse.latest.score}. Cards update the moment a scoresheet is saved.
        </p>
      </header>
      <Facts facts={pulse.facts} />
      <div className="pulse-grid">
        <figure className="pulse-fig pulse-wide">
          <figcaption>
            <b>This week&apos;s movers</b>
            <span>Height is the card rating change. Size is points that night.</span>
          </figcaption>
          <BalloonRace movers={pulse.movers.filter((m) => m.delta !== 0)} />
          {pulse.movers.some((m) => m.delta === 0) && (
            <p className="pulse-note">
              Held steady: {pulse.movers.filter((m) => m.delta === 0).map((m) => m.name).join(", ")}.
            </p>
          )}
          {pulse.satOut.length > 0 && (
            <p className="pulse-note">
              Sat this one out: {pulse.satOut.map((id) => squad.find((r) => r.id === id)?.name ?? playerName(id)).join(", ")}.
            </p>
          )}
        </figure>
        <figure className="pulse-fig">
          <figcaption>
            <b>Who carried their side</b>
            <span>Bubble size is season points. The ring shows their average share of their side&apos;s points.</span>
          </figcaption>
          <ImpactBubbles impact={pulse.impact} />
        </figure>
        <figure className="pulse-fig">
          <figcaption>
            <b>Who sets up whom</b>
            <span>Each arc runs from the passer (hollow) to the scorer (filled). Thicker means more often.</span>
          </figcaption>
          <AssistArcs duos={pulse.duos} squad={squad} />
        </figure>
      </div>
      <Legend />
    </section>
  );
}

function Facts({ facts }: { facts: Fact[] }) {
  if (!facts.length) return null;
  return (
    <ul className="pulse-facts">
      {facts.map((f) => (
        <li key={f.key} className={`pulse-fact is-${f.tone}`}>
          <span className="pulse-fact-v">{f.value}</span>
          <span className="pulse-fact-t">{f.title}</span>
          <span className="pulse-fact-who">
            {f.who.map((id, i) => (
              <span key={id}>
                {i > 0 && (f.key === "duo" ? " → " : ", ")}
                <a href={`/squad#${id}`}>{playerName(id)}</a>
              </span>
            ))}
          </span>
          <span className="pulse-fact-d">{f.key === "duo" ? "assists between them" : f.detail}</span>
        </li>
      ))}
    </ul>
  );
}

function BalloonRace({ movers }: { movers: Mover[] }) {
  if (!movers.length) return <p className="pulse-empty">Nobody&apos;s card moved this week. Everyone held their level.</p>;
  const n = movers.length;
  const step = 64;
  const W = Math.max(300, n * step + 50);
  const unit = 38;
  const top = 58;
  const base = top + 2 * unit;
  const H = base + 2 * unit + 62;
  const x = (i: number) => 40 + step / 2 + i * step;
  return (
    <div className="pulse-scroll" tabIndex={0} aria-label="This week's rating changes">
      <svg className="pulse-svg" viewBox={`0 0 ${W} ${H}`} style={{ width: W, maxWidth: "none" }} role="img" aria-label="Rating change per player this week">
        {[-2, -1, 1, 2].map((d) => (
          <line key={d} x1={30} x2={W - 6} y1={base - d * unit} y2={base - d * unit} className="pulse-grid-line" />
        ))}
        <line x1={30} x2={W - 6} y1={base} y2={base} className="pulse-base" />
        {[2, 1, -1, -2].map((d) => (
          <text key={d} x={2} y={base - d * unit + 4} className="pulse-axis">
            <Delta v={d} />
          </text>
        ))}
        {movers.map((m, i) => {
          const cx = x(i);
          const cy = base - m.delta * unit;
          const r = 7 + Math.sqrt(Math.max(0, m.points)) * 3;
          const up = m.delta > 0;
          return (
            <a key={m.id} href={`/squad#${m.id}`} className={`balloon ${up ? "is-up" : "is-down"}`}>
              <title>{`${m.name}: ${m.delta > 0 ? "+" : ""}${m.delta} (${m.before} → ${m.after}) · ${pts(m.points)}, ${m.goals}G ${m.assists}A${m.result ? ` · ${m.result}` : ""}`}</title>
              <path d={`M${cx} ${up ? cy + r : cy - r} Q${cx + 6} ${(cy + base) / 2} ${cx} ${base}`} className="balloon-string" />
              <circle cx={cx} cy={cy} r={r} fill={POS_FILL[m.position]} className="balloon-body" />
              <ellipse cx={cx - r * 0.35} cy={cy - r * 0.35} rx={r * 0.28} ry={r * 0.18} fill="#fff" opacity="0.45" />
              <text x={cx} y={up ? cy - r - 22 : cy + r + 14} className={`balloon-delta ${up ? "is-up" : "is-down"}`} textAnchor="middle">
                <Delta v={m.delta} />
              </text>
              <text x={cx} y={up ? cy - r - 7 : cy + r + 29} className="balloon-name" textAnchor="middle">
                {m.name}
              </text>
            </a>
          );
        })}
      </svg>
    </div>
  );
}

/** Greedy circle packing: each circle goes to the free spot closest to the centre. */
function pack(radii: number[]): { x: number; y: number }[] {
  const placed: { x: number; y: number; r: number }[] = [];
  const out: { x: number; y: number }[] = [];
  const gap = 2;
  for (const r of radii) {
    if (!placed.length) {
      placed.push({ x: 0, y: 0, r });
      out.push({ x: 0, y: 0 });
      continue;
    }
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (const p of placed)
      for (let k = 0; k < 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        const cx = p.x + Math.cos(a) * (p.r + r + gap);
        const cy = p.y + Math.sin(a) * (p.r + r + gap);
        if (placed.some((q) => Math.hypot(q.x - cx, q.y - cy) < q.r + r + gap - 0.01)) continue;
        const d = Math.hypot(cx * 0.8, cy);
        if (d < bestD) {
          bestD = d;
          best = { x: cx, y: cy };
        }
      }
    const b = best ?? { x: 0, y: 0 };
    placed.push({ ...b, r });
    out.push(b);
  }
  return out;
}

function ImpactBubbles({ impact }: { impact: Impact[] }) {
  const xs = impact.filter((x) => x.points > 0);
  if (!xs.length) return <p className="pulse-empty">No points scored yet.</p>;
  const radii = xs.map((x) => 9 + Math.sqrt(x.points) * 6.5);
  const pos = pack(radii);
  const pad = 6;
  const minX = Math.min(...pos.map((p, i) => p.x - radii[i])) - pad;
  const maxX = Math.max(...pos.map((p, i) => p.x + radii[i])) + pad;
  const minY = Math.min(...pos.map((p, i) => p.y - radii[i])) - pad;
  const maxY = Math.max(...pos.map((p, i) => p.y + radii[i])) + pad;
  return (
    <svg className="pulse-svg pulse-fit" viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role="img" aria-label="Season points per player">
      {xs.map((x, i) => {
        const r = radii[i];
        const { x: cx, y: cy } = pos[i];
        const ringR = r + 2.5;
        const circ = 2 * Math.PI * ringR;
        return (
          <a key={x.id} href={`/squad#${x.id}`} className="bubble">
            <title>{`${x.name}: ${pts(x.points)} in ${x.games} ${x.games === 1 ? "game" : "games"} · carried ${Math.round(x.carry * 100)}% of their side's points per game · ${x.goals}G ${x.assists}A`}</title>
            <circle cx={cx} cy={cy} r={r} fill={POS_FILL[x.position]} className="bubble-body" />
            <circle
              cx={cx}
              cy={cy}
              r={ringR}
              className="bubble-ring"
              strokeDasharray={`${(circ * Math.min(1, x.carry)).toFixed(1)} ${circ.toFixed(1)}`}
              transform={`rotate(-90 ${cx} ${cy})`}
            />
            {r >= 17 ? (
              <>
                <text x={cx} y={cy - 1} textAnchor="middle" className="bubble-name" style={{ fontSize: Math.min(13, r * 0.42) }}>
                  {x.name}
                </text>
                <text x={cx} y={cy + Math.min(13, r * 0.42)} textAnchor="middle" className="bubble-pts" style={{ fontSize: Math.min(11, r * 0.34) }}>
                  {x.points} · {Math.round(x.carry * 100)}%
                </text>
              </>
            ) : (
              <text x={cx} y={cy + 3} textAnchor="middle" className="bubble-pts" style={{ fontSize: 8 }}>
                {x.name.slice(0, 3)}
              </text>
            )}
          </a>
        );
      })}
    </svg>
  );
}

function AssistArcs({ duos, squad }: { duos: Duo[]; squad: readonly FormRating[] }) {
  if (!duos.length)
    return (
      <p className="pulse-empty">
        No assists recorded yet. Add the assister on the scoresheet and the partnerships draw themselves here.
      </p>
    );
  const posOf = (id: string): Position => squad.find((r) => r.id === id)?.position ?? "CM";
  const ids = [...new Set(duos.flatMap((d) => [d.from, d.to]))].sort(
    (a, b) => POS_ORDER.indexOf(posOf(a)) - POS_ORDER.indexOf(posOf(b)) || playerName(a).localeCompare(playerName(b)),
  );
  const W = Math.max(320, ids.length * 46 + 30);
  const span = (W - 40) / Math.max(1, ids.length - 1);
  const xOf = (id: string) => 20 + ids.indexOf(id) * span;
  const maxArc = Math.max(...duos.map((d) => Math.abs(xOf(d.to) - xOf(d.from)) / 2));
  const base = Math.min(230, maxArc + 16);
  const squash = Math.min(1, (base - 12) / maxArc);
  const H = base + 74;
  return (
    <div className="pulse-scroll" tabIndex={0} aria-label="Assist partnerships">
      <svg className="pulse-svg" viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", minWidth: Math.min(W, 520) }} role="img" aria-label="Who assists whom">
        {duos.map((d) => {
          const x1 = xOf(d.from);
          const x2 = xOf(d.to);
          const r = Math.abs(x2 - x1) / 2;
          return (
            <path
              key={`${d.from}-${d.to}`}
              d={`M${x1} ${base} A${r} ${r * squash} 0 0 ${x2 > x1 ? 1 : 0} ${x2} ${base}`}
              className="arc"
              stroke={POS_FILL[posOf(d.from)]}
              strokeWidth={1.5 + d.count * 1.8}
            >
              <title>{`${playerName(d.from)} → ${playerName(d.to)}: ${d.count} ${d.count === 1 ? "assist" : "assists"}`}</title>
            </path>
          );
        })}
        {ids.map((id) => {
          const scores = duos.some((d) => d.to === id);
          return (
            <a key={id} href={`/squad#${id}`}>
              <circle cx={xOf(id)} cy={base} r={5} className={scores ? "arc-node is-scorer" : "arc-node"} stroke={POS_FILL[posOf(id)]} fill={scores ? POS_FILL[posOf(id)] : "var(--surface)"} />
              <text x={xOf(id) - 3} y={base + 14} textAnchor="start" transform={`rotate(40 ${xOf(id) - 3} ${base + 14})`} className="balloon-name">
                {playerName(id)}
              </text>
            </a>
          );
        })}
      </svg>
    </div>
  );
}

function Legend() {
  return (
    <p className="pulse-legend">
      {POS_ORDER.map((p) => (
        <span key={p}>
          <i style={{ background: POS_FILL[p] }} />
          {p}
        </span>
      ))}
    </p>
  );
}
