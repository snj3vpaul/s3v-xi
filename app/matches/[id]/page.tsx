import { Icon } from "@/components/Icon";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CHIPS, playerName } from "@/config/club";
import { matchSummary, selectorName } from "@/lib/league/derive";
import { fmtDate } from "@/lib/format";
import { correctionDeadline, rulesFrom } from "@/lib/league/ledger";
import { FAIR_PLAY_LABEL, ROTATION_LABEL, rulesVersionOf, scoreSelection, winnerOf } from "@/lib/scoring/rules";
import { isAdmin } from "@/lib/server/auth";
import { getState } from "@/lib/server/store";
import { EventLine } from "@/components/EventLine";
import { hasShotLog, matchShots, SHOT_LABEL } from "@/lib/league/shotStats";
import { MATCH_MINUTES, fmtMinute } from "@/lib/league/matchClock";
import { TeamsView } from "@/components/TeamsView";
import { TeamShape } from "@/components/TeamShape";
import { Kicker, Name, Points } from "@/components/ui";
import { TeamOfWeekBoard } from "@/components/TeamOfWeekBoard";
import { teamsOfTheWeek } from "@/lib/league/teamOfWeek";
import { generateMatchCentre } from "@/lib/matchCentre/generate";
import { fantasyLens, formStrip, headToHeadRecord, matchPreview, seasonCards, sideIn } from "@/lib/matchCentre/league";
import { liveSelection } from "@/lib/league/captaincy";
import { MatchCentre } from "@/components/matchCentre/MatchCentre";
import { MatchPreview } from "@/components/matchCentre/Preview";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Match report" };

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [state, admin] = await Promise.all([getState(), isAdmin()]);
  const m = state.matchDays.find((x) => x.id === id);
  if (!m) notFound();
  const rules = rulesFrom(state.settings);
  const { score, lines, format } = matchSummary(m, state);
  const ranked = [...lines.values()].sort((a, b) => b.points - a.points || b.goals - a.goals || playerName(a.playerId).localeCompare(playerName(b.playerId)));
  const sels = m.status === "played" ? m.selections.map((s) => scoreSelection(s, m, rules, lines)).sort((a, b) => b.points - a.points) : [];
  const history = state.audit.filter((a) => a.matchId === m.id && a.action.startsWith("scorecard"));
  const deadline = correctionDeadline(m, state.settings);
  const v2 = rulesVersionOf(m) >= 2;
  const v3 = rulesVersionOf(m) >= 3;
  const showDef = v3 && ranked.some((l) => l.defence);
  // Match Centre once the scorecard is in; a preview from real history before that.
  const centre =
    m.status === "played" && m.draw
      ? {
          data: generateMatchCentre(m, { points: Object.fromEntries([...lines].map(([pid, l]) => [pid, l.points])) }),
          lens: fantasyLens(m, rules),
          h2h: headToHeadRecord(state.matchDays, m.kickoffAt, true),
          cards: seasonCards(state.matchDays, m.kickoffAt, rules),
          form: m.attendees
            .map((pid) => ({ playerId: pid, side: sideIn(m, pid), form: formStrip(state.matchDays, pid, m.kickoffAt, true) }))
            .filter((f): f is typeof f & { side: "A" | "B" } => !!f.side),
        }
      : null;
  const totw = m.status === "played" ? (teamsOfTheWeek(state.matchDays, rules).find((t) => t.matchId === m.id) ?? null) : null;
  const preview = m.status !== "played" ? matchPreview(state.matchDays, m, liveSelection(state), rules) : null;

  return (
    <main className="wrap stack-lg">
      <header className="stack">
        <Kicker label="Match report" no={format ?? undefined} />
        <h1>{m.label || fmtDate(m.date)}</h1>
        <div className="row">
          <Link href="/matches"><Icon name="arrow-left" /> All matches</Link>
          {admin && m.draw && <Link className="btn btn-sm" href={`/admin/match/${m.id}`}>{m.scorecardAt ? "Correct scorecard" : "Enter scorecard"}</Link>}
        </div>
      </header>

      {centre && (
        <MatchCentre data={centre.data} motm={m.motm ?? {}} h2h={centre.h2h} lens={centre.lens} cards={centre.cards} form={centre.form} date={m.date} />
      )}

      {totw && totw.seven.length > 0 && (
        <section className="stack" aria-labelledby="totw-h">
          <h2 id="totw-h" className="mgrid-title">
            Team of the Week <Link className="small" href={`/team-of-the-week?gw=${totw.gw}`}>Every week <Icon name="arrow-up-right" /></Link>
          </h2>
          <TeamOfWeekBoard team={totw} matchLink={false} />
        </section>
      )}

      {m.draw ? (
        <>
          <TeamsView draw={m.draw} score={m.status === "played" ? score : undefined} />
          <TeamShape matchId={m.id} teams={{ A: m.draw.teamA, B: m.draw.teamB }} />
        </>
      ) : (
        <p className="muted">Teams not posted yet. The captains pick sides on WhatsApp.</p>
      )}

      {m.status === "played" && (
        <div className="grid grid-2" style={{ alignItems: "start" }}>
          <section className="panel">
            <h3>Scoresheet</h3>
            {m.events.length ? (
              <ul style={{ listStyle: "none", padding: 0, margin: "0.5rem 0 0" }}>
                {m.events.map((e) => <EventLine key={e.id} e={e} rules={rules} version={rulesVersionOf(m)} />)}
              </ul>
            ) : (
              <p className="muted">0–0. The keepers had a day.</p>
            )}
            {v2 && (m.motm?.A || m.motm?.B) && (
              <p className="small" style={{ marginBottom: 0 }}>
                <b>Man of the Match:</b> {[m.motm?.A && `${playerName(m.motm.A)} (White)`, m.motm?.B && `${playerName(m.motm.B)} (Red)`].filter(Boolean).join(" · ")}
              </p>
            )}
            {v2 && (
              <p className="small" style={{ marginBottom: 0 }}>
                <b>Result:</b>{" "}
                {m.noResult ? "No result (abandoned), no win bonus" : (() => {
                  const w = winnerOf(m);
                  return w ? `${w === "A" ? "White" : "Red"} win, +3 to each of their players` : "Draw, no win bonus";
                })()}
              </p>
            )}
            {v2 && (m.rotationMissed?.length ?? 0) > 0 && (
              <p className="small muted" style={{ marginBottom: 0 }}>
                <b>Missed rotation:</b> {m.rotationMissed!.map((r) => `${playerName(r.playerId)} (${ROTATION_LABEL[r.reason].toLowerCase()})`).join(", ")}
              </p>
            )}
            {v2 && (m.fairPlayLost?.length ?? 0) > 0 && (
              <p className="small muted" style={{ marginBottom: 0 }}>
                <b>Lost fair play:</b> {m.fairPlayLost!.map((f) => `${playerName(f.playerId)} (${FAIR_PLAY_LABEL[f.reason].short.toLowerCase()})`).join(", ")}
              </p>
            )}
          </section>
          <section className="panel">
            <h3>Points on the day</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Player</th><th className="r">Pts</th><th className="r">G</th><th className="r">A</th><th className="r">OG</th>
                    {v2 && (
                      <>
                        <th className="r" title="Winning team (+3)">Win</th>
                        <th className="r" title="Man of the Match (+4)">MOTM</th>
                        <th className="r" title="Fair play (+1)">FP</th>
                        <th className="r" title="Missed rotation (−2)">Rot</th>
                        {showDef && <th className="r" title="Defensive bonus: defenders and CMs, by goals their side conceded">Def</th>}
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {ranked.map((l) => (
                    <tr key={l.playerId}>
                      <td><Name id={l.playerId} /></td>
                      <td className="r pts"><Points v={l.points} /></td>
                      <td className="r">{l.goals}</td>
                      <td className="r">{l.assists + (rules.secondAssistEnabled ? l.secondAssists : 0)}</td>
                      <td className="r">{l.ownGoals}</td>
                      {v2 && (
                        <>
                          <td className="r">{l.wins ? "🏆" : ""}</td>
                          <td className="r">{l.motm ? <Icon name="star" label="Man of the Match" /> : ""}</td>
                          <td className="r">{l.fairPlay ? "✓" : "–"}</td>
                          <td className="r">{l.rotationMissed ? <span className="neg">−2</span> : "✓"}</td>
                          {showDef && <td className="r">{l.defence ? `+${l.defence}` : ""}</td>}
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="table-key">
              G goals · A assists · OG own goals{v2 && <> · Win +3 each · MOTM Man of the Match +4 · FP fair play +1 · Rot skipped a GK or sub turn −2{showDef && <> · Def defensive bonus</>}</>}
            </p>
          </section>
        </div>
      )}

      {preview && <MatchPreview preview={preview} cards={seasonCards(state.matchDays, undefined, rules)} isAdmin={admin} matchId={m.id} />}

      {/* Live tally while the match is on; once the scorecard is in, the Match Centre's shot map has it. */}
      {m.draw && !centre && hasShotLog(m) && (() => {
        const t = matchShots(m);
        const rows: { label: string; a: number; b: number }[] = [
          { label: "Shots", a: t.A.shots, b: t.B.shots },
          { label: "On target", a: t.A.onTarget, b: t.B.onTarget },
          { label: "Saves made", a: t.B.saved, b: t.A.saved },
        ];
        const savers = new Map<string, number>();
        for (const s of m.shots ?? []) if (s.outcome === "saved" && s.keeperId) savers.set(s.keeperId, (savers.get(s.keeperId) ?? 0) + 1);
        return (
          <section className="panel">
            <h3>Shots &amp; saves</h3>
            <p className="small muted" style={{ margin: "0.25rem 0 0" }}>
              White on the left, Red on the right. Goals count as shots on target. {m.status !== "played" && "Live tally, still going."}
            </p>
            <div className="shot-bars">
              {rows.map((r) => (
                <div key={r.label} className="shot-bar">
                  <span className="lbl">{r.label}</span>
                  <b className="num">{r.a}</b>
                  <span className="track" role="img" aria-label={`${r.label}: White ${r.a}, Red ${r.b}`}>
                    <span className="a" style={{ flex: r.a || (r.b ? 0 : 1) }} />
                    <span className="b" style={{ flex: r.b || (r.a ? 0 : 1) }} />
                  </span>
                  <b className="num r">{r.b}</b>
                </div>
              ))}
            </div>
            {(() => {
              // Goals: from the scorecard once it's in (minutes are optional there), else the live taps.
              const played = m.status === "played";
              const timed = (m.shots ?? []).filter((x) => x.minute && !(played && x.outcome === "goal"));
              const goalMarks = played
                ? m.events.filter((e) => e.minute && e.kind !== "own_goal").map((e) => ({ id: e.id, side: e.side, minute: e.minute!, who: playerName(e.scorerId) }))
                : [];
              for (const x of timed) if (x.outcome === "goal") goalMarks.push({ id: x.id, side: x.side, minute: x.minute!, who: x.shooterId ? playerName(x.shooterId) : "" });
              const marks = timed.filter((x) => x.outcome !== "goal");
              if (!marks.length && !goalMarks.length) return null;
              const end = Math.max(MATCH_MINUTES, ...marks.map((x) => x.minute!), ...goalMarks.map((g) => g.minute));
              const X = (min: number) => 8 + ((min - 0.5) / end) * 584;
              return (
                <>
                <svg className="shot-timeline" viewBox="0 0 600 56" role="img" aria-label={`By minute: ${[...goalMarks.map((g) => `${g.side === "A" ? "White" : "Red"} goal ${fmtMinute(g.minute)}`), ...marks.map((x) => `${x.side === "A" ? "White" : "Red"} ${SHOT_LABEL[x.outcome].line} ${fmtMinute(x.minute!)}`)].join(", ")}`}>
                  <line x1="8" x2="592" y1="28" y2="28" stroke="var(--line)" strokeWidth="1.5" />
                  {[15, 30, 45, 60].filter((t) => t <= end).map((t) => (
                    <g key={t}>
                      <line x1={X(t + 0.5)} x2={X(t + 0.5)} y1="22" y2="34" stroke="var(--line)" />
                      <text x={X(t + 0.5)} y="54" textAnchor="middle" fontSize="10" fill="var(--muted)">{t}′</text>
                    </g>
                  ))}
                  {goalMarks.map((g) => {
                    const cy = g.side === "A" ? 14 : 42;
                    return (
                      <g key={g.id}>
                        <circle cx={X(g.minute)} cy={cy} r="7.5" fill="var(--forest-ui)" stroke="var(--bg)" strokeWidth="1.5" />
                        <circle cx={X(g.minute)} cy={cy} r="2.5" fill="var(--bg)" />
                        <title>{`${fmtMinute(g.minute)} goal${g.who ? `, ${g.who}` : ""}`}</title>
                      </g>
                    );
                  })}
                  {marks.map((x) => {
                    const cy = x.side === "A" ? 14 : 42;
                    const fill = x.side === "A" ? "var(--taupe)" : "var(--brick)";
                    return x.outcome === "saved" ? (
                      <rect key={x.id} x={X(x.minute!) - 4.5} y={cy - 4.5} width="9" height="9" fill={fill}><title>{`${fmtMinute(x.minute!)} save`}</title></rect>
                    ) : (
                      <circle key={x.id} cx={X(x.minute!)} cy={cy} r="4.5" fill={x.outcome === "on" ? fill : "none"} stroke={fill} strokeWidth="2">
                        <title>{`${fmtMinute(x.minute!)} ${SHOT_LABEL[x.outcome].line}`}</title>
                      </circle>
                    );
                  })}
                </svg>
                <p className="small muted" style={{ margin: "0.2rem 0 0" }}>Timeline: White above the line, Red below · ◉ goal · ○ shot · ● attempt on goal · ■ save.</p>
                </>
              );
            })()}
            {savers.size > 0 && (
              <p className="small" style={{ marginBottom: 0 }}>
                <b>Saves:</b> {[...savers].sort((x, y) => y[1] - x[1]).map(([id, n]) => `${playerName(id)} ${n}`).join(" · ")}
              </p>
            )}
            <p className="small muted" style={{ marginBottom: 0 }}>
              {(["off", "on", "saved"] as const).map((o) => `${SHOT_LABEL[o].button}: ${SHOT_LABEL[o].hint.toLowerCase()}`).join(". ")}.
            </p>
          </section>
        );
      })()}

      {sels.length > 0 && (
        <section className="panel">
          <h3>Pick 7 results</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Selector</th><th className="r">Hits</th><th className="hide-sm">Their seven</th><th className="r">Pts</th></tr></thead>
              <tbody>
                {sels.map((r) => (
                  <tr key={r.selectorId}>
                    <td>{selectorName(state, r.selectorId)}</td>
                    <td className="r">{r.hits}/{r.picks.length}</td>
                    <td className="small hide-sm">
                      {r.perPick
                        .map(
                          (p) =>
                            `${p.role === "bench" ? "bench " : ""}${playerName(p.playerId)}${p.captain ? (p.multiplier === 3 ? " (TC)" : " (C)") : p.playerId === r.viceCaptain ? " (VC)" : ""}${
                              !p.played ? " (DNP)" : p.role === "bench" && !p.counted ? " (unused)" : ""
                            }`,
                        )
                        .join(", ")}
                      {r.chip ? ` · ${CHIPS[r.chip].label}` : ""}
                    </td>
                    <td className="r pts">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {history.length > 0 && (
        <section className="panel stack">
          <h3>Scorecard history</h3>
          <ul className="small" style={{ margin: 0, paddingLeft: "1.1rem" }}>
            {history.map((h) => (
              <li key={h.id}>
                {new Date(h.at).toLocaleString("en-CA", { timeZone: "America/Toronto" })} —{" "}
                {h.action === "scorecard.create" ? "scorecard published" : `corrected: “${h.reason}”`}
              </li>
            ))}
          </ul>
          {deadline && (
            <p className="small muted">
              Corrections {deadline.getTime() > Date.now() ? "allowed until" : "closed on"}{" "}
              {deadline.toLocaleDateString("en-CA", { timeZone: "America/Toronto" })}.
            </p>
          )}
        </section>
      )}
    </main>
  );
}
