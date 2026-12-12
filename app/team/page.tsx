import { Icon } from "@/components/Icon";
import { currentSides } from "@/lib/league/sides";
import type { Metadata } from "next";
import Link from "next/link";
import { CHIPS, CLUB, PICKABLE, playerName } from "@/config/club";
import { SERIES, TEAM_NAMES } from "@/config/schedule";
import { selectorName, upcoming } from "@/lib/league/derive";
import { fmtDate } from "@/lib/format";
import {
  chipFor,
  chipsUsed,
  currentBench,
  currentCaptain,
  currentSquad,
  currentViceCaptain,
  lockedSelections,
  nextDeadlineMatch,
  rulesFrom,
  unavailableFor,
  outForMatch,
} from "@/lib/league/ledger";
import type { Selection } from "@/lib/league/types";
import { currentStars, fitToFormation, isFormationValid } from "@/lib/league/pick7";
import { liveOwnership, liveSelection } from "@/lib/league/captaincy";
import { squadNews } from "@/lib/league/squadNews";
import { SquadNewsPanel } from "@/components/SquadNewsPanel";
import { buildPick7Table, selectorBreakdown } from "@/lib/league/pick7Table";
import { managerHistory } from "@/lib/league/gameweeks";
import { GwHistory } from "@/components/GwHistory";
import { PointsBreakdown } from "@/components/PointsBreakdown";
import { fmtKickoff } from "@/lib/league/schedule";
import { playedMatches, scoreSelection } from "@/lib/scoring/rules";
import { currentUser } from "@/lib/server/session";
import { getState } from "@/lib/server/store";
import { CalendarLinks } from "@/components/CalendarLinks";
import { Countdown, TeamPicker } from "@/components/TeamPicker";
import { ChipsPanel } from "@/components/ChipsPanel";
import { AvailabilityToggle } from "@/components/AvailabilityToggle";

/** "Vikram (captain), Archit (vice-captain), … · bench Harry · Triple Captain" */
function sevenLine(s: Pick<Selection, "picks" | "captain" | "viceCaptain" | "bench" | "chip">): string {
  const names = s.picks.map((id) => (id === s.captain ? `${playerName(id)} (captain)` : id === s.viceCaptain ? `${playerName(id)} (vice-captain)` : playerName(id))).join(", ");
  return [names, s.bench ? `bench ${playerName(s.bench)}` : null, s.chip ? CHIPS[s.chip].label : null].filter(Boolean).join(" · ");
}
import { Kicker, Points } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My Team" };

export default async function TeamPage() {
  const [state, me] = await Promise.all([getState(), currentUser()]);
  const sides = currentSides(state);
  const now = new Date();
  const next = nextDeadlineMatch(state, now);
  const live = upcoming(state, now);
  // Kick-off has passed but the scorecard isn't in yet: this week's sevens are locked and revealed.
  const lockedNow = live && now.getTime() >= new Date(live.kickoffAt).getTime() ? live : null;
  const lockedSels = lockedNow ? lockedSelections(state, lockedNow, now) : [];
  const rules = rulesFrom(state.settings);
  const pick7 = buildPick7Table(state, rules);
  const rankedCount = pick7.filter((r) => r.rank !== null).length;
  const played = playedMatches(state.matchDays);
  const last = played.at(-1);
  const lastResults = last
    ? last.selections.map((s) => scoreSelection(s, last, rules)).sort((a, b) => b.points - a.points || b.hits - a.hits)
    : [];
  const squad = me ? (currentSquad(me) ?? []) : [];
  const legacy = squad.length > 0 && !isFormationValid(squad);
  const stars = currentStars(state.matchDays);
  // Same live "selected by" as the home page: every manager's current seven for this gameweek.
  const ownership = liveOwnership(liveSelection(state));
  const myRow = me ? pick7.find((r) => r.id === me.id && r.rank !== null) : undefined;
  const myBreakdown = me ? selectorBreakdown(state, rules, me.id) : null;
  const myHistory = me ? managerHistory(state, rules, me.id, now) : [];
  const openGw = myHistory.at(-1)?.locked === false ? myHistory.at(-1)! : null;
  const prevGw = openGw ? myHistory.at(-2) : undefined;
  const deadlineLabel = next ? fmtKickoff(next.kickoffAt, SERIES.timeZone) : null;
  const nextLabel = next ? fmtDate(next.date) : null;
  // Week flags plus admin-set absences (travelling, injured) covering the next match day.
  const unavailable = outForMatch(state, next);
  const weekFlags = unavailableFor(next);
  const news = squadNews(state, now);
  const mine = new Set([...squad, ...(me ? [currentBench(me)] : [])].filter(Boolean) as string[]);
  const myAway = news.away.filter((a) => mine.has(a.playerId));
  const myCaptain = me ? currentCaptain(me) : null;
  const myBench = me ? currentBench(me) : null;
  const myChip = me && next ? (chipFor(me, next.id)?.chip ?? null) : null;
  const myLocked = me && lockedNow ? lockedSels.find((s) => s.selectorId === me.id) : undefined;

  return (
    <main className="wrap stack-lg">
      <header className="stack">
        <Kicker label="Pick 7" no="My Team" />
        <h1>
          Back your <em>seven.</em>
        </h1>
        <p className="lede">
          Choose {CLUB.picksPerSelector} of the {PICKABLE.length}, captain one, and bank what they score on Thursday, whichever side they end up on.{" "}
          <Link href="/rules#pick7">How it works</Link>
        </p>
      </header>

      {!me ? (
        <section className="panel stack">
          <div className="row spread" style={{ alignItems: "flex-start" }}>
            <div>
              <h2>Try it now</h2>
              <p className="muted" style={{ margin: 0 }}>
                Build a seven with no account. When you like it, create a free account and it&apos;s waiting for you.{" "}
                Already playing? <Link href="/login">Log in</Link>
              </p>
            </div>
            {next && (
              <div style={{ textAlign: "right" }}>
                <div className="small muted">Locks in</div>
                <Countdown to={next.kickoffAt} />
              </div>
            )}
          </div>
          <TeamPicker
            sides={sides}
            guest
            initial={[]}
            saved={[]}
            savedCaptain={null}
            unavailable={unavailable}
            nextLabel={nextLabel}
            stars={stars}
            ownership={ownership}
            deadlineLabel={deadlineLabel}
          />
        </section>
      ) : (
        <>
          {myLocked && lockedNow && (
            <section className="panel stack" style={{ borderColor: "var(--accent)" }}>
              <div className="row spread">
                <h3>Locked for {fmtDate(lockedNow.date)}</h3>
                <span className="badge badge-kit">Locked at kick-off</span>
              </div>
              <p style={{ margin: 0 }}>{sevenLine(myLocked)}</p>
            </section>
          )}

          <section className="panel stack">
            <div className="row spread" style={{ alignItems: "flex-start" }}>
              <div>
                <div className="kicker" style={{ marginBottom: "0.3rem" }}><b>Next deadline</b></div>
                <h2>{next ? `${TEAM_NAMES.A} vs ${TEAM_NAMES.B}` : "No fixture scheduled"}</h2>
                {next && <div className="muted">{deadlineLabel} · Pick 7 locks at kick-off</div>}
              </div>
              {next && (
                <div style={{ textAlign: "right" }}>
                  <div className="small muted">Time left</div>
                  <Countdown to={next.kickoffAt} />
                </div>
              )}
            </div>
            {!squad.length && <div className="alert alert-warn">You haven&apos;t picked a team yet — choose {CLUB.picksPerSelector} players below.</div>}
            {!legacy && squad.length > 0 && me && !currentCaptain(me) && (
              <div className="alert alert-warn">
                New: choose a captain. Tap <b>C</b> on one of your seven and save. Their points count double. Until you do, your seven still
                plays, just without a captain.
              </div>
            )}
            {legacy && (
              <div className="alert alert-warn">
                New formation: your old seven doesn&apos;t fit it. We&apos;ve kept the players who do; fill the empty seats and save before the
                deadline, or your team won&apos;t be entered this week.
              </div>
            )}
            {myAway.length > 0 && (
              <div className="alert alert-warn">
                <b>{myAway.map((a) => playerName(a.playerId)).join(" and ")}</b> {myAway.length === 1 ? "is" : "are"} away for{" "}
                {news.match?.gw ? `GW${news.match.gw}` : "the next match"} and won&apos;t score. Swap them out before kick-off (your bench sub can
                only cover one).
                {myCaptain && myAway.some((a) => a.playerId === myCaptain) && (
                  <> {playerName(myCaptain)} is your captain: pick a new one, or the armband passes to your vice-captain.</>
                )}
              </div>
            )}
            <SquadNewsPanel news={news} mine={mine} />
            <TeamPicker
            sides={sides}
              initial={legacy ? fitToFormation(squad) : squad}
              saved={squad}
              savedCaptain={myCaptain}
              savedVice={currentViceCaptain(me)}
              savedBench={myBench}
              unavailable={unavailable}
              nextLabel={nextLabel}
              stars={stars}
              ownership={ownership}
              deadlineLabel={deadlineLabel}
            />
            {lockedNow && !next && <p className="small muted">This week is locked. Changes you make now count from next week.</p>}
          </section>

          <div className="grid grid-2" style={{ alignItems: "start" }}>
            <section className="panel stack">
              <div className="panel-head">
                <h3>Chips</h3>
                {myChip && <span className="badge badge-kit">{CHIPS[myChip].label} on</span>}
              </div>
              <p className="small muted" style={{ margin: 0 }}>
                One chip per match day. Play it before kick-off; you can cancel any time until then and get it back.
              </p>
              <ChipsPanel
                used={chipsUsed(state, me)}
                active={myChip}
                nextLabel={nextLabel}
                hasSeven={squad.length > 0 && !legacy}
                hasCaptain={!!myCaptain}
                hasBench={!!myBench}
              />
            </section>
            <section className="panel stack">
              <h3>Can&apos;t make it?</h3>
              {me.playerId && next ? (
                <AvailabilityToggle
                  playerName={playerName(me.playerId)}
                  out={!!weekFlags[me.playerId]}
                  note={weekFlags[me.playerId]?.note}
                  nextLabel={nextLabel!}
                />
              ) : (
                <p className="small muted" style={{ margin: 0 }}>
                  {me.playerId ? "There's no upcoming match day." : <>Link your account to your player on the <Link href="/account">Account page</Link> to flag yourself out for a week.</>}
                </p>
              )}
              {Object.keys(unavailable).length > 0 && (
                <p className="small" style={{ margin: 0 }}>
                  <b>Out for {nextLabel}:</b> {Object.keys(unavailable).map(playerName).join(", ")}
                </p>
              )}
            </section>
          </div>

          {myHistory.length > 0 && (
            <section className="panel stack" id="transfers">
              <div className="panel-head">
                <h3>{openGw ? `GW${openGw.n} changes` : "Team history"}</h3>
                {openGw && <span className="small muted">Locks at kick-off</span>}
              </div>
              {openGw?.changes && (
                <p className="gw-summary" style={{ margin: 0 }}>
                  {openGw.changes.newTeam
                    ? `This is your first team. It plays from GW${openGw.n}.`
                    : !openGw.changes.changed
                      ? `No changes yet. Your GW${prevGw?.n ?? openGw.n - 1} team carries over as it is.`
                      : `You've made ${openGw.changes.transfers === 1 ? "1 transfer" : `${openGw.changes.transfers} transfers`}${
                          openGw.changes.captain ? " and changed your captain" : ""
                        } since GW${prevGw?.n ?? openGw.n - 1}. Other selectors see how many, not who, until kick-off.`}
                </p>
              )}
              <GwHistory rows={myHistory} owner />
            </section>
          )}

          <div className="grid grid-2" style={{ alignItems: "start" }}>
            <section className="panel stack">
              <h3>My season</h3>
              {myRow ? (
                <>
                <div className="grid grid-3" style={{ gap: "0.5rem" }}>
                  <div className="stat-tile"><div className="v num">{myRow.rank}{myRow.sharedRank ? "=" : ""}</div><div className="l">of {rankedCount} selectors</div></div>
                  <div className="stat-tile"><div className="v num">{myRow.points}</div><div className="l">points</div></div>
                  <div className="stat-tile"><div className="v num">{myRow.totalPicks ? Math.round((myRow.hits / myRow.totalPicks) * 100) : 0}%</div><div className="l">hit rate</div></div>
                </div>
                <p className="small" style={{ margin: 0 }}><Link href="/table#pick7">See the full Pick 7 table <Icon name="arrow-right" /></Link></p>
                </>
              ) : (
                <p className="muted" style={{ margin: 0 }}>Pick your seven to join the table on 0 points.</p>
              )}
              {myBreakdown && myBreakdown.rounds.length > 0 && <PointsBreakdown data={myBreakdown} />}
            </section>
            <section className="panel stack">
              <h3>Never miss a Thursday</h3>
              <p className="small muted" style={{ margin: 0 }}>
                {me.emailReminders ? "You'll get a reminder email on Wednesday evening and Thursday midday." : "Reminder emails are off."}{" "}
                <Link href="/account">Change</Link>. Add the fixtures to your calendar too:
              </p>
              <CalendarLinks />
            </section>
          </div>
        </>
      )}


      {lockedNow && lockedSels.length > 0 && (
        <section className="panel stack">
          <div className="panel-head">
            <h2>{fmtDate(lockedNow.date)} — picks revealed</h2>
            <Link href={`/matches/${lockedNow.id}`}>See the teams</Link>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Selector</th><th>Their seven</th></tr></thead>
              <tbody>
                {lockedSels.map((s) => (
                  <tr key={s.selectorId}>
                    <td>{selectorName(state, s.selectorId)}</td>
                    <td className="small">{sevenLine(s)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {last && (
        <section className="panel stack">
          <div className="panel-head">
            <h2>Last round · {fmtDate(last.date)}</h2>
            <Link href={`/matches/${last.id}`}>Match report</Link>
          </div>
          {lastResults.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Selector</th><th className="r">Hits</th><th className="hide-sm">Picks (points)</th><th className="r">Pts</th></tr></thead>
                <tbody>
                  {lastResults.map((r) => (
                    <tr key={r.selectorId}>
                      <td>{selectorName(state, r.selectorId)}</td>
                      <td className="r">{r.hits}/{r.picks.length}</td>
                      <td className="small hide-sm">
                        {r.perPick.map((p, i) => (
                          <span key={p.playerId} className={p.played && p.counted ? "" : "muted"}>
                            {i > 0 && ", "}
                            {p.role === "bench" ? "bench " : ""}
                            {playerName(p.playerId)}
                            {p.captain ? (p.multiplier === 3 ? " (captain ×3)" : " (captain)") : ""}{" "}
                            {!p.played ? "(didn’t play)" : p.counted ? <Points v={p.points} /> : "(bench, not used)"}
                          </span>
                        ))}
                        {r.chip ? ` · ${CHIPS[r.chip].label}` : ""}
                      </td>
                      <td className="r pts">{r.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No picks were locked for that match day.</p>
          )}
        </section>
      )}
    </main>
  );
}
