import type { Metadata } from "next";
import type React from "react";
import Link from "next/link";
import { POSITIONS, POSITION_LABEL, isDropIn, type Position } from "@/config/club";
import { DropInBadge, Kicker } from "@/components/ui";
import { Mascot } from "@/components/Mascot";
import { AnimePortrait } from "@/components/AnimePortrait";
import { HoloCard } from "@/components/HoloCard";
import { portraitFor } from "@/config/portraits";
import { FACE_LABEL, FACE_STATS, RATINGS_SEED, SKILLS, rate, type FaceStat } from "@/lib/league/ratings";
import { squadPulse, type Impact, type RatingPoint } from "@/lib/league/squadPulse";
import { SquadSearch } from "@/components/squad/SquadSearch";
import { GOAL_STYLE_LABEL } from "@/lib/scoring/rules";
import type { GoalStyle } from "@/lib/league/types";
import { getPlayer } from "@/config/club";
import { formMoves, squadWithForm, type FormRating } from "@/lib/league/ratingForm";
import { deriveSeason } from "@/lib/league/derive";
import { getState } from "@/lib/server/store";
import { simulateSeason } from "@/lib/league/simulate";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "The squad" };

/**
 * The squad page is for finding a player and seeing where they stand: the card
 * rating sits on the card face next to this week's change, and the web shows
 * the shape behind it. Still no tiers and no best-to-worst order: groups are by
 * position, alphabetical inside. The week's charts live on /stats (#pulse).
 */

/**
 * Web scale: square-root from 25 (the lowest a skill can be) to 95 at the rim. Order along each
 * spoke is kept, but gaps are squeezed, so a defender's web still looks like a full player
 * next to an all-rounder's and the shape tells the story rather than the size.
 */
const WEB_MIN = 25;
const WEB_MAX = 95;
const SIGNATURE = new Set(["Box to box", "Clinical finisher", "Ball winner", "Finesse shot", "Leadership", "Long shot taker"]);

/** The player's two strongest areas, in words. */
function strengths(face: Record<FaceStat, number>): FaceStat[] {
  return [...FACE_STATS].sort((a, b) => face[b] - face[a]).slice(0, 2);
}
const strengthsText = (face: Record<FaceStat, number>) => strengths(face).map((g) => FACE_LABEL[g].toLowerCase()).join(" and ");

function Web({ face, ghost, size = 168 }: { face: Record<FaceStat, number>; ghost?: Record<FaceStat, number> | null; size?: number }) {
  const c = 50;
  const R = 34;
  const pt = (i: number, f: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / FACE_STATS.length;
    return [c + Math.cos(a) * R * f, c + Math.sin(a) * R * f] as const;
  };
  const frac = (v: number) => Math.sqrt(Math.max(0.01, Math.min(1, (v - WEB_MIN) / (WEB_MAX - WEB_MIN))));
  const ring = (f: number) => FACE_STATS.map((_, i) => pt(i, f).join(",")).join(" ");
  const shape = FACE_STATS.map((g, i) => pt(i, frac(face[g])).join(",")).join(" ");
  return (
    <svg className="web" viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`Strongest at ${strengthsText(face)}`}>
      {[1, 0.66, 0.33].map((f) => (
        <polygon key={f} points={ring(f)} className="web-ring" />
      ))}
      {FACE_STATS.map((_, i) => {
        const [x, y] = pt(i, 1);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} className="web-spoke" />;
      })}
      {ghost && <polygon points={FACE_STATS.map((g, i) => pt(i, frac(ghost[g])).join(",")).join(" ")} className="web-ghost" />}
      <polygon points={shape} className="web-shape" />
      {FACE_STATS.map((g, i) => {
        const [x, y] = pt(i, 1.24);
        return (
          <text key={g} x={x} y={y} className="web-label" textAnchor="middle" dominantBaseline="middle">
            {g}
          </text>
        );
      })}
    </svg>
  );
}

interface CardWeek {
  timeline: RatingPoint[];
  /** Change from the latest played match (0 if they sat out or didn't move). */
  delta: number;
  prevFace: Record<FaceStat, number> | null;
  impact: Impact | null;
}

function Sparkline({ tl }: { tl: RatingPoint[] }) {
  if (tl.length < 2) return null;
  const w = 132;
  const h = 34;
  const vals = tl.map((p) => p.ovr);
  const lo = Math.min(...vals) - 1;
  const hi = Math.max(...vals) + 1;
  const x = (i: number) => 4 + (i * (w - 8)) / (tl.length - 1);
  const y = (v: number) => h - 4 - ((v - lo) / (hi - lo)) * (h - 8);
  return (
    <svg className="fut-spark" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <polyline points={tl.map((p, i) => `${x(i)},${y(p.ovr)}`).join(" ")} />
      {tl.map((p, i) => (
        <circle key={p.matchId} cx={x(i)} cy={y(p.ovr)} r={i === tl.length - 1 ? 3 : 1.8} className={p.change > 0 ? "is-up" : p.change < 0 ? "is-down" : undefined} />
      ))}
    </svg>
  );
}

/** Halfway line and centre circle, drawn into the panel the player stands on. */
function PitchMarks() {
  return (
    <svg className="fut-pitch" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <line x1="-40" y1="172" x2="240" y2="172" />
      <circle cx="100" cy="172" r="66" />
      <circle cx="100" cy="172" r="1.6" />
    </svg>
  );
}

function Card({ r, week }: { r: FormRating; week: CardWeek }) {
  const inForm = !r.form.fixed && r.form.total > 0;
  const d = week.delta;
  const tags = [r.style, ...r.traits.filter((t) => SIGNATURE.has(t))].slice(0, 3);
  const look = portraitFor(r.id);
  const phase = (r.id.length * 0.9) % 5;
  const badge =
    d !== 0 ? (
      <span className="fut-tag">
        <span className={`fut-form ${d > 0 ? "is-up" : "is-down"}${Math.abs(d) >= 2 ? " is-big" : ""}`} title="Card rating change from the latest match">
          {d > 0 ? `▲${d}` : `▼${-d}`}<span className="fut-form-wk"> this week</span>
        </span>
      </span>
    ) : (
      inForm && (
        <span className="fut-tag">
          <span className="fut-form is-up" title="Above their scouted level">In form ▲</span>
        </span>
      )
    );
  const goalDna = Object.entries(week.impact?.goalTypes ?? {}).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
  return (
    <HoloCard
      id={r.id}
      className={`fut fut-${r.position.toLowerCase()}${Math.abs(d) >= 2 ? " fut-big-move" : ""}`}
      style={{ "--pt-phase": `${phase}s` } as React.CSSProperties}
      idle={!!look}
      label={`${r.name}, ${POSITION_LABEL[r.position].one}, card rating ${r.ovr}`}
      phase={phase}
    >
      <header className="fut-stage">
        <PitchMarks />
        {look ? (
          <AnimePortrait id={r.id} look={look} phase={phase} className="fut-portrait" />
        ) : (
          <Mascot id={r.id} size={132} className="fut-stage-mascot" />
        )}
        <span className="fut-ovr">
          <b title="Card rating">{r.ovr}</b>
          <span>{r.position}</span>
        </span>
        {badge}
      </header>
      <h2 className="fut-name">
        {r.name}
        {isDropIn(r.id) && <DropInBadge />}
      </h2>
      <p className="fut-tags">{tags.join(" · ")}</p>
      <figure className="fut-figure">
        <Web face={r.face} ghost={week.prevFace} />
        <figcaption className="fut-best">Best at {strengthsText(r.face)}</figcaption>
      </figure>
      <details className="fut-more">
        <summary>The numbers</summary>
        <div className="fut-rating">
          <div>
            <span className="fut-rating-n">{r.ovr}</span>
            <span className="fut-rating-l">
              card rating
              {d !== 0 && <b className={d > 0 ? "is-up" : "is-down"}> {d > 0 ? `▲${d}` : `▼${-d}`}</b>}
            </span>
          </div>
          <Sparkline tl={week.timeline} />
        </div>
        <dl className="fut-face">
          {FACE_STATS.map((g) => {
            const ch = week.prevFace ? r.face[g] - week.prevFace[g] : 0;
            return (
              <div key={g} title={FACE_LABEL[g]}>
                <dd>
                  {r.face[g]}
                  {ch !== 0 && <small className={ch > 0 ? "is-up" : "is-down"}>{ch > 0 ? `▲${ch}` : `▼${-ch}`}</small>}
                </dd>
                <dt>{g}</dt>
              </div>
            );
          })}
        </dl>
        {week.impact && (
          <p className="fut-season">
            {week.impact.games} {week.impact.games === 1 ? "game" : "games"} · {week.impact.points} {Math.abs(week.impact.points) === 1 ? "pt" : "pts"} · {week.impact.goals}G {week.impact.assists}A ·{" "}
            {week.impact.wins}W {week.impact.draws}D {week.impact.losses}L
          </p>
        )}
        {goalDna.length > 0 && (
          <p className="fut-dna">
            Goal DNA:{" "}
            {goalDna.map(([t, n]) => (
              <span key={t}>
                {GOAL_STYLE_LABEL[t as GoalStyle]}
                {n && n > 1 ? ` ×${n}` : ""}
              </span>
            ))}
          </p>
        )}
        <div className="fut-meta">
          <span>Skill moves {r.skillMoves}/5 · weak foot {r.weakFoot}/5</span>
          <span>{r.foot} foot · work rate {r.workRate.att}/{r.workRate.def}</span>
          <span className="fut-traits">{r.traits.join(" · ")}</span>
        </div>
        <div className="fut-skills">
          {FACE_STATS.map((g) => (
            <section key={g}>
              <h3>{FACE_LABEL[g]}</h3>
              <ul>
                {SKILLS[g].map((s) => (
                  <li key={s}>
                    <span>{s}</span>
                    <span className="fut-bar" aria-hidden="true">
                      <i style={{ width: `${r.skills[s]}%` }} />
                    </span>
                    <b>{r.skills[s]}</b>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </details>
    </HoloCard>
  );
}

export default async function SquadPage({ searchParams }: { searchParams: Promise<{ pos?: string; example?: string; sort?: string }> }) {
  const q = await searchParams;
  const pos = POSITIONS.includes(q.pos as Position) ? (q.pos as Position) : null;
  const byRating = q.sort === "rating";
  const exampleSeed = q.example?.replace(/[^a-z0-9]/gi, "").slice(0, 12) || null;
  const state = exampleSeed ? simulateSeason(exampleSeed, 6).state : await getState();
  const { played, standings, rules } = deriveSeason(state);
  const squad = squadWithForm(formMoves(played, standings));
  const pulse = squadPulse(played, state.matchDays, rules, squad);
  const lastId = pulse.latest?.matchId;
  const weekOf = (r: FormRating): CardWeek => {
    const timeline = pulse.timelines.get(r.id) ?? [];
    const now = timeline.at(-1);
    const delta = now && now.matchId === lastId ? now.change : 0;
    const prevOvr = timeline.length > 1 ? timeline.at(-2)!.ovr : r.baseOvr;
    const player = getPlayer(r.id);
    const prevFace = prevOvr !== r.ovr && player ? rate(player, RATINGS_SEED, prevOvr).face : null;
    return { timeline, delta, prevFace, impact: pulse.impact.find((x) => x.id === r.id) ?? null };
  };

  // Grouped by position, alphabetical inside by default (no pecking order); rating order on request.
  const groups = POSITIONS.filter((p) => !pos || p === pos).map((p) => ({
    pos: p,
    players: squad
      .filter((r) => r.position === p)
      .toSorted((a, b) => (byRating ? b.ovr - a.ovr : 0) || a.name.localeCompare(b.name)),
  }));
  const href = (p: Position | null = pos, rating = byRating) => {
    const s = new URLSearchParams({
      ...(exampleSeed ? { example: exampleSeed } : {}),
      ...(p ? { pos: p } : {}),
      ...(rating ? { sort: "rating" } : {}),
    }).toString();
    return s ? `/squad?${s}` : "/squad";
  };

  const up = pulse.movers.filter((m) => m.delta > 0);
  const down = pulse.movers.filter((m) => m.delta < 0);
  const names = (ms: typeof up) =>
    ms.map((m, i) => (
      <span key={m.id}>
        {i > 0 && ", "}
        <a href={`#${m.id}`}>{m.name}</a>
      </span>
    ));

  return (
    <main className="wrap stack-lg">
      <header className="stack">
        <Kicker label="The squad" no="Player webs" />
        <h1>
          Every player, <em>their shape.</em>
        </h1>
        <p className="lede">
          The number is the card rating; the web shows what&apos;s behind it across six skills. Both move each week once
          the scoresheet is in, and a dashed outline marks last week&apos;s web. None of it affects points or Pick 7.
        </p>
        {pulse.latest && (
          <p className="squad-week">
            <b>
              GW{pulse.latest.gw} · {pulse.latest.score}
            </b>
            {up.length > 0 && (
              <span>
                <span className="is-up">▲ Up</span> {names(up)}
              </span>
            )}
            {down.length > 0 && (
              <span>
                <span className="is-down">▼ Down</span> {names(down)}
              </span>
            )}
            <Link href="/stats#pulse">The week in charts →</Link>
          </p>
        )}
      </header>

      <div className="squad-controls">
        <nav className="row squad-chips" aria-label="Position">
          <Link className="chip" aria-current={!pos ? "true" : undefined} href={href(null)}>
            Everyone
          </Link>
          {POSITIONS.map((p) => (
            <Link key={p} className="chip" aria-current={pos === p ? "true" : undefined} href={href(p)}>
              {POSITION_LABEL[p].many}
            </Link>
          ))}
        </nav>
        <SquadSearch />
        <nav className="squad-sort" aria-label="Sort">
          <span>Sort</span>
          <Link aria-current={!byRating ? "true" : undefined} href={href(pos, false)} scroll={false}>A–Z</Link>
          <Link aria-current={byRating ? "true" : undefined} href={href(pos, true)} scroll={false}>Rating</Link>
        </nav>
      </div>

      {groups.map((g) =>
        g.players.length ? (
          <section key={g.pos} className="stack" aria-labelledby={`pos-${g.pos}`} data-squad-group>
            <h2 id={`pos-${g.pos}`} className="squad-group">
              {POSITION_LABEL[g.pos].many} <span className="muted">{g.players.length}</span>
            </h2>
            <div className="fut-grid">
              {g.players.map((r) => (
                <div key={r.id} className="fut-cell" data-squad-name={r.name.toLowerCase()}>
                  <Card r={r} week={weekOf(r)} />
                </div>
              ))}
            </div>
          </section>
        ) : null,
      )}
    </main>
  );
}
