import { Icon } from "@/components/Icon";
/** Match preview for a match that hasn't been played: form, head to head and Pick 7 ownership. All real. */
import Link from "next/link";
import { playerName } from "@/config/club";
import type { Side } from "@/lib/league/types";
import type { MatchPreview as Preview, SeasonCards } from "@/lib/matchCentre/league";
import { FormStrip, FunCards } from "./FunCards";
import { AllTime } from "./HeadToHead";
import { InView } from "./InView";
import { Chapter, pct, SIDE_NAME, SideMark } from "./parts";

export function MatchPreview({ preview, cards, isAdmin, matchId }: { preview: Preview; cards: SeasonCards; isAdmin: boolean; matchId: string }) {
  const { teams } = preview;
  const owned = [...preview.players].filter((p) => p.selectedBy > 0).sort((a, b) => b.selectedBy - a.selectedBy || playerName(a.playerId).localeCompare(playerName(b.playerId)));
  const hot = [...preview.players].filter((p) => p.apps).sort((a, b) => b.formPoints - a.formPoints)[0];
  const lean = preview.sideForm.A === preview.sideForm.B ? null : preview.sideForm.A > preview.sideForm.B ? "A" : "B";
  return (
    <div className="match-centre stack-lg" aria-label="Match preview">
      <aside className="mc-intro small">
        <p className="label" style={{ margin: 0 }}>Preview</p>
        <p style={{ margin: "0.3rem 0 0" }}>
          Built from real results only. The full Match Centre opens here as soon as an admin enters the scorecard.
          {isAdmin && <> <Link href={`/admin/match/${matchId}`}>Enter the result <Icon name="arrow-right" /></Link></>}
        </p>
      </aside>

      <Chapter no="01" id="pv-form" title={teams ? <>Who&apos;s <em>in form.</em></> : <>Teams <em>to come.</em></>} lede={teams ? "Last five games for everyone on the sheet, oldest first, and their points over those games." : "The captains pick sides on WhatsApp. Form shows here once the team sheet is posted."}>
        {teams ? (
          <InView className="panel mc-figure">
            <div className="mc-form-grid">
              {(["A", "B"] as Side[]).map((s) => (
                <div key={s}>
                  <p className="mc-lineup-head"><SideMark side={s} /> {SIDE_NAME[s]} <span className="muted">{preview.sideForm[s]} pts in their last five</span></p>
                  <ul className="mc-form-list">
                    {preview.players.filter((p) => p.side === s).sort((a, b) => b.formPoints - a.formPoints).map((p) => (
                      <li key={p.playerId}>
                        <span>{playerName(p.playerId)} <span className="muted small">{p.position ?? ""}</span></span>
                        <span className="row" style={{ gap: "0.5rem" }}>
                          <FormStrip form={p.form} label={playerName(p.playerId)} />
                          <b className="num mc-form-pts">{p.apps ? p.formPoints : "new"}</b>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="small" style={{ marginBottom: 0 }}>
              {lean ? `${SIDE_NAME[lean]}'s line-up comes in with more points from recent weeks.` : "Both line-ups arrive with the same recent points."}
              {hot && ` Hottest: ${playerName(hot.playerId)}, ${hot.formPoints} in their last ${Math.min(5, hot.apps)}.`}
            </p>
          </InView>
        ) : null}
      </Chapter>

      <Chapter no="02" id="pv-h2h" title={<>Head <em>to head.</em></>} lede="White against Red, every week so far.">
        <AllTime h2h={preview.h2h} />
      </Chapter>

      <Chapter no="03" id="pv-pick7" title={<>Pick 7 <em>ownership.</em></>} lede="Who managers are backing right now. It moves every time someone saves their seven, until kick-off.">
        <InView className="panel mc-figure">
          {preview.pick7Teams && owned.length ? (
            <ol className="mc-rank mc-rank-wide">
              {owned.slice(0, 10).map((p) => (
                <li key={p.playerId}>
                  <span>{p.side && <SideMark side={p.side} />} {playerName(p.playerId)}{p.captainedBy > 0 && <span className="muted small"> · C {pct(p.captainedBy)}</span>}</span>
                  <span className="mc-rank-bar"><span style={{ width: pct(p.selectedBy) }} /></span>
                  <b className="num">{pct(p.selectedBy)}</b>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted small">{teams ? "Nobody on this sheet is in a Pick 7 team yet." : "No Pick 7 teams saved yet."}</p>
          )}
          <p className="small muted" style={{ marginBottom: 0 }}>Share of the {preview.pick7Teams} current Pick 7 {preview.pick7Teams === 1 ? "team" : "teams"}. C = captained by.</p>
        </InView>
      </Chapter>

      <section className="mc-chapter" aria-labelledby="pv-season-title">
        <header className="mc-chapter-head">
          <p className="kicker"><b>Season so far</b></p>
          <h2 id="pv-season-title">The <em>race.</em></h2>
        </header>
        <FunCards cards={cards} form={[]} />
      </section>
    </div>
  );
}
