import { Icon } from "@/components/Icon";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fmtDate } from "@/lib/format";
import { canCorrect, correctionDeadline, liveGoalsAsEvents } from "@/lib/league/ledger";
import { rulesVersionOf } from "@/lib/scoring/rules";
import { isAdmin } from "@/lib/server/auth";
import { getState } from "@/lib/server/store";
import { AdminLogin } from "@/components/AdminLogin";
import { ScorecardEditor } from "@/components/ScorecardEditor";
import { TeamSheetEditor } from "@/components/TeamSheetEditor";
import { AvailabilityAdmin } from "@/components/AvailabilityAdmin";
import { ShotTracker } from "@/components/ShotTracker";
import { MatchClock } from "@/components/MatchClock";
import { Kicker } from "@/components/ui";
import { DetailedStatsForm } from "@/components/DetailedStatsForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Match day" };

export default async function ScorecardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await isAdmin()))
    return (
      <main className="wrap stack-lg">
        <h1>Admin <em>only.</em></h1>
        <AdminLogin />
      </main>
    );
  const state = await getState();
  const m = state.matchDays.find((x) => x.id === id);
  if (!m) notFound();
  const deadline = correctionDeadline(m, state.settings);
  const version = rulesVersionOf(m);
  // Before full time the scorecard starts from the goals tapped in live.
  const liveGoals = m.scorecardAt ? [] : liveGoalsAsEvents(m);
  // The clock shows from 12 hours before kick-off until the scorecard is in (or 3 hours after).
  const serverNow = Date.now();
  const sinceKickoff = serverNow - new Date(m.clockStartedAt ?? m.kickoffAt).getTime();
  const showClock = !m.scorecardAt && sinceKickoff > -12 * 3_600_000 && sinceKickoff < 3 * 3_600_000;

  return (
    <main className="wrap stack-lg">
      <header className="stack">
        <Kicker label={m.scorecardAt ? "Correction" : "Match day"} no={fmtDate(m.date)} />
        <h1>
          {m.scorecardAt ? <>Correct the <em>scoresheet.</em></> : !m.draw ? <>This week&apos;s <em>teams.</em></> : <>Full time. <em>Who scored?</em></>}
        </h1>
        <p className="muted">
          {!m.draw
            ? "Once the captains have picked sides on WhatsApp, enter the teams here. You can change them any time until the scorecard is in."
            : version >= 2
              ? "Log each goal, pick a Man of the Match for each team, then check conduct: fair play and who did their goalkeeper and sub stints."
              : "One entry per goal, in order. Pick the type first — it decides who can get an assist."}{" "}
          <Link href={`/matches/${m.id}`}>Match report <Icon name="arrow-right" /></Link>
        </p>
      </header>

      {showClock && (
        <MatchClock matchId={m.id} kickoffAt={m.kickoffAt} clockStartedAt={m.clockStartedAt ?? null} serverNow={serverNow} canRestart={sinceKickoff > -30 * 60_000} />
      )}

      <details className="panel" open={!m.draw}>
        <summary className="display" style={{ cursor: "pointer", fontSize: "1.2rem" }}>
          1 · Team sheet{m.draw ? ` (White ${m.draw.teamA.length} · Red ${m.draw.teamB.length})` : ""}
        </summary>
        <div style={{ marginTop: "0.75rem" }}>
          <TeamSheetEditor matchId={m.id} initialA={m.draw?.teamA ?? []} initialB={m.draw?.teamB ?? []} locked={!!m.scorecardAt} />
        </div>
      </details>

      {!m.scorecardAt && (
        <details className="panel" open={(m.unavailable?.length ?? 0) > 0}>
          <summary className="display" style={{ cursor: "pointer", fontSize: "1.2rem" }}>
            Availability{m.unavailable?.length ? ` (${m.unavailable.length} out)` : ""}
          </summary>
          <div style={{ marginTop: "0.75rem" }}>
            <AvailabilityAdmin matchId={m.id} flagged={m.unavailable ?? []} />
          </div>
        </details>
      )}

      {!m.draw ? (
        <div className="panel muted">2 · Scorecard: save the team sheet first.</div>
      ) : (
        <>
          <details className="panel" open={!m.scorecardAt}>
            <summary className="display" style={{ cursor: "pointer", fontSize: "1.2rem" }}>
              Live: shots &amp; saves{m.shots?.length ? ` (${m.shots.length})` : ""}
            </summary>
            <div style={{ marginTop: "0.75rem" }}>
              <ShotTracker matchId={m.id} teams={{ A: m.draw.teamA, B: m.draw.teamB }} floater={m.draw.floater} initial={m.shots ?? []} scorecardIn={!!m.scorecardAt} />
            </div>
          </details>
          <h2 className="display" style={{ margin: 0, fontSize: "1.2rem" }}>2 · Scorecard</h2>
          {liveGoals.length > 0 && (
            <p className="small muted" style={{ margin: 0 }}>
              Pre-filled from {liveGoals.length} live {liveGoals.length === 1 ? "goal" : "goals"}. Fill in any missing scorers, add goals
              nobody tapped in, then publish.
            </p>
          )}
          <ScorecardEditor
            key={m.scorecardAt ? "published" : `live-${liveGoals.map((g) => g.id).join(".")}`}
            matchId={m.id}
            attendees={m.attendees}
            draw={m.draw}
            initial={m.scorecardAt ? m.events : liveGoals}
            initialMotm={m.motm ?? null}
            initialFairPlayLost={m.fairPlayLost ?? []}
            initialRotation={{ missed: m.rotationMissed ?? [], checked: !!m.rotationChecked, noResult: !!m.noResult }}
            version={version}
            settings={state.settings}
            isCorrection={m.scorecardAt !== null}
            windowOpen={canCorrect(m, state.settings, new Date())}
            deadline={deadline?.toISOString() ?? null}
          />
          {m.scorecardAt && (
            <details className="panel" open={!!m.detail}>
              <summary className="display" style={{ cursor: "pointer", fontSize: "1.2rem" }}>
                3 · Detailed stats (optional){m.detail ? " · some recorded" : ""}
              </summary>
              <div style={{ marginTop: "0.75rem" }}>
                <DetailedStatsForm
                  matchId={m.id}
                  teams={{
                    A: [...m.draw.teamA, ...(m.draw.floater && (m.draw.floaterFirstHalf ?? "A") === "A" ? [m.draw.floater] : [])],
                    B: [...m.draw.teamB, ...(m.draw.floater && m.draw.floaterFirstHalf === "B" ? [m.draw.floater] : [])],
                  }}
                  events={m.events}
                  initial={m.detail ?? null}
                  hasShotLog={(m.shots ?? []).some((x) => x.outcome !== "goal")}
                />
              </div>
            </details>
          )}
        </>
      )}
    </main>
  );
}
