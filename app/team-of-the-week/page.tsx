import type { Metadata } from "next";
import Link from "next/link";
import { rangeSummary } from "@/config/club";
import { Empty, Kicker } from "@/components/ui";
import { TeamOfWeekBoard } from "@/components/TeamOfWeekBoard";
import { fmtDate } from "@/lib/format";
import { rulesFrom } from "@/lib/league/ledger";
import { simulateSeason } from "@/lib/league/simulate";
import { teamsOfTheWeek } from "@/lib/league/teamOfWeek";
import { getState } from "@/lib/server/store";
import { Sealed } from "@/components/Sealed";
import { nextDeadlineMatch } from "@/lib/league/ledger";
import { gwOf } from "@/lib/league/gameweeks";
import { fmtKickoff } from "@/lib/league/schedule";
import { SERIES } from "@/config/schedule";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Team of the Week" };

export default async function TeamOfTheWeekPage({ searchParams }: { searchParams: Promise<{ gw?: string; example?: string }> }) {
  const q = await searchParams;
  const exampleSeed = q.example?.replace(/[^a-z0-9]/gi, "").slice(0, 12) || null;
  const state = exampleSeed ? simulateSeason(exampleSeed, 6).state : await getState();
  const teams = teamsOfTheWeek(state.matchDays, rulesFrom(state.settings));
  const team = teams.find((t) => String(t.gw) === q.gw) ?? teams[0];
  const open = nextDeadlineMatch(state, new Date());
  const openGw = open ? gwOf(state.matchDays, open.id) : null;
  const href = (gw: number) => `/team-of-the-week?${new URLSearchParams({ ...(exampleSeed ? { example: exampleSeed } : {}), gw: String(gw) })}`;

  return (
    <main className="wrap stack-lg">
      <header className="stack">
        <Kicker label="Team of the Week" no={team ? `GW${team.gw}` : undefined} />
        <h1>
          The week&apos;s best <em>seven.</em>
        </h1>
        <p className="lede">
          Straight off the scoresheet: the seven who banked the most points each Thursday, in a shape you could have picked ({rangeSummary()}).
        </p>
        {exampleSeed && <p className="small muted">Example season, not real results.</p>}
      </header>

      {!team ? (
        <Empty>The first Team of the Week appears once a scorecard is in.</Empty>
      ) : (
        <>
          {teams.length > 1 && (
            <nav className="row totw-gws" aria-label="Gameweek">
              {teams.map((t) => (
                <Link key={t.gw} className="chip" aria-current={t.gw === team.gw ? "true" : undefined} href={href(t.gw)} scroll={false}>
                  GW{t.gw}
                </Link>
              ))}
            </nav>
          )}

          {openGw !== null && open && (
            <Sealed
              open={false}
              className="totw-sealed"
              title={`GW${openGw} Team of the Week`}
              note={`Sealed until the scoresheet is in. Kick-off ${fmtKickoff(open.kickoffAt, SERIES.timeZone).replace(/\.$/, "")}.`}
            >
              <ul className="totw-ghosts" aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => (
                  <li key={i}>
                    <svg viewBox="0 0 200 220"><path d="M70 18 Q100 34 130 18 L168 34 Q184 41 190 58 L198 92 L166 104 L160 86 L160 206 Q100 216 40 206 L40 86 L34 104 L2 92 L10 58 Q16 41 32 34 Z" /></svg>
                  </li>
                ))}
              </ul>
            </Sealed>
          )}

          {team.gw === teams[0].gw ? (
            <Sealed open title={`GW${team.gw}`} openedNote="Unsealed at full time" className="totw-seal">
              <TeamOfWeekBoard team={team} />
            </Sealed>
          ) : (
            <TeamOfWeekBoard team={team} />
          )}

          {teams.length > 1 && (
            <section className="stack" aria-labelledby="totw-all">
              <h2 id="totw-all" className="mgrid-title">
                Every week
              </h2>
              <ol className="totw-weeks">
                {teams.map((t) => (
                  <li key={t.gw}>
                    <Link href={href(t.gw)} scroll={false} aria-current={t.gw === team.gw ? "true" : undefined}>
                      <span className="totw-weeks-gw">GW{t.gw}</span>
                      <span className="totw-weeks-date">{fmtDate(t.date)}</span>
                      <span className="totw-weeks-names">{t.seven.map((x) => x.name).join(", ")}</span>
                      <span className="totw-weeks-total">{t.total} pts</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </main>
  );
}
