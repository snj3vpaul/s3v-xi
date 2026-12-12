import { Icon } from "@/components/Icon";
import Link from "next/link";
import { CLUB, playerName } from "@/config/club";
import { SERIES, TEAM_NAMES } from "@/config/schedule";
import { fmtKickoff } from "@/lib/league/schedule";
import { matchSummary, selectorName } from "@/lib/league/derive";
import { rulesFrom } from "@/lib/league/ledger";
import { scoreSelection, winnerOf } from "@/lib/scoring/rules";
import { shortDate } from "@/lib/format";
import type { LeagueState, MatchDay, Side } from "@/lib/league/types";
import { Jersey } from "@/components/Jersey";
import { CalendarLinks } from "@/components/CalendarLinks";
import { ShareResult } from "./ShareResult";

const initial = (id: string) => playerName(id).charAt(0).toUpperCase();
const pts = (n: number) => `${n} ${Math.abs(n) === 1 ? "pt" : "pts"}`;

/**
 * "This Thursday" on the home page: last week's result (the night's story, with
 * a share button for the group chat) beside the next fixture (kick-off, lock,
 * team sheet and the one call to action).
 */
export function ThursdayCards({ state, last, next }: { state: LeagueState; last: MatchDay | null; next: MatchDay | null }) {
  return (
    <section id="thursday" className="thursday" aria-labelledby="thursday-h">
      <h2 id="thursday-h" className="sr-only">This Thursday</h2>
      {last ? <LastCard state={state} m={last} /> : <EmptyLast />}
      <NextCard next={next} />
    </section>
  );
}

function LastCard({ state, m }: { state: LeagueState; m: MatchDay }) {
  const { score, lines } = matchSummary(m, state);
  const rules = rulesFrom(state.settings);
  const w = m.noResult ? null : winnerOf(m);
  const best = [...lines.values()].sort((a, b) => b.points - a.points || b.goals - a.goals)[0] ?? null;
  const motm = (["A", "B"] as Side[]).map((s) => m.motm?.[s]).filter((x): x is string => !!x);
  const sels = m.selections
    .map((s) => ({ id: s.selectorId, points: scoreSelection(s, m, rules, lines).points }))
    .sort((a, b) => b.points - a.points);
  const topSel = sels[0] ?? null;
  const scorers = new Map<string, number>();
  for (const e of m.events) if (e.kind !== "own_goal") scorers.set(e.scorerId, (scorers.get(e.scorerId) ?? 0) + 1);
  const scorerList = [...scorers.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const result = w ? `${TEAM_NAMES[w]} won` : m.noResult ? "No result" : "Honours even";
  const shareText = `${CLUB.name} Thursday: ${TEAM_NAMES.A} ${score.A}–${score.B} ${TEAM_NAMES.B}.${best ? ` ${playerName(best.playerId)} top-scored with ${pts(best.points)}.` : ""}${topSel ? ` Best Pick 7: ${selectorName(state, topSel.id)}, ${pts(topSel.points)}.` : ""}`;

  return (
    <article className="thu-card thu-last theme-night" aria-labelledby="thu-last-h">
      <header className="thu-head">
        <h3 id="thu-last-h">Last Thursday</h3>
        <span>{shortDate(m.date)} · {result}</span>
      </header>
      <p className="thu-score" aria-label={`${TEAM_NAMES.A} ${score.A}, ${TEAM_NAMES.B} ${score.B}`}>
        <span className={`thu-side is-A${w === "A" ? " is-win" : ""}`}><i className="bib bib-A" aria-hidden="true" />{TEAM_NAMES.A}</span>
        <b className="num">{score.A}</b>
        <span className="thu-dash" aria-hidden="true">–</span>
        <b className="num">{score.B}</b>
        <span className={`thu-side is-B${w === "B" ? " is-win" : ""}`}>{TEAM_NAMES.B}<i className="bib bib-B" aria-hidden="true" /></span>
      </p>
      {scorerList.length > 0 && (
        <p className="thu-scorers">
          {scorerList.map(([id, n], i) => (
            <span key={id}>{i > 0 && " · "}{playerName(id)}{n > 1 ? ` ×${n}` : ""}</span>
          ))}
        </p>
      )}
      <dl className="thu-facts">
        {best && (
          <div>
            <dt>Top scorer of the night</dt>
            <dd>
              <Jersey side={m.draw?.teamA.includes(best.playerId) ? "A" : "B"} size={34} mark={initial(best.playerId)} />
              <span><b>{playerName(best.playerId)}</b> {pts(best.points)}</span>
            </dd>
          </div>
        )}
        {motm.length > 0 && (
          <div>
            <dt>Man of the Match</dt>
            <dd><span>{motm.map(playerName).join(" · ")}</span></dd>
          </div>
        )}
        {topSel && (
          <div>
            <dt>Best Pick 7</dt>
            <dd><span><b>{selectorName(state, topSel.id)}</b> {pts(topSel.points)}</span></dd>
          </div>
        )}
      </dl>
      <div className="thu-actions">
        <Link className="btn" href={`/matches/${m.id}`}>Match report <Icon name="arrow-right" /></Link>
        <ShareResult text={shareText} path={`/matches/${m.id}`} />
      </div>
    </article>
  );
}

function EmptyLast() {
  return (
    <article className="thu-card thu-last theme-night" aria-labelledby="thu-last-h">
      <header className="thu-head">
        <h3 id="thu-last-h">Last Thursday</h3>
      </header>
      <p className="thu-empty">No results yet. The first scoresheet lands after the opening Thursday, and it shows up right here.</p>
    </article>
  );
}

function NextCard({ next }: { next: MatchDay | null }) {
  const label = next ? fmtKickoff(next.kickoffAt, SERIES.timeZone) : null;
  return (
    <article className="thu-card thu-next" aria-labelledby="thu-next-h">
      <header className="thu-head">
        <h3 id="thu-next-h">Next Thursday</h3>
        {!next && <span>To be confirmed</span>}
      </header>
      {next ? (
        <>
          <p className="thu-when">{label}</p>
          <ul className="thu-steps">
            <li className={next.draw ? "is-done" : undefined}>
              {next.draw ? (
                <>Teams are up: {next.draw.teamA.length} v {next.draw.teamB.length}. <Link href={`/matches/${next.id}`}>See the sheet</Link></>
              ) : (
                <>Captains draft {TEAM_NAMES.A} and {TEAM_NAMES.B} on WhatsApp; the sheet goes up here.</>
              )}
            </li>
            <li>Pick 7 locks at kick-off. Your seven carries over if you don&apos;t change it.</li>
          </ul>
          <div className="thu-actions">
            <Link className="btn btn-primary btn-lg" href="/team">Pick your seven</Link>
          </div>
          <details className="thu-cal">
            <summary>Add Thursdays to your calendar</summary>
            <CalendarLinks />
          </details>
        </>
      ) : (
        <p className="thu-empty">The next fixture isn&apos;t confirmed yet. Check back after the admin posts it.</p>
      )}
    </article>
  );
}
