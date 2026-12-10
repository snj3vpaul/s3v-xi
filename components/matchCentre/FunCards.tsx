/** Season-so-far cards: Golden Boot, scoring streaks, Iron Keeper, hat-tricks and form strips. */
import Link from "next/link";
import { playerName } from "@/config/club";
import { fmtDate } from "@/lib/format";
import type { FormResult, SeasonCards } from "@/lib/matchCentre/league";
import type { Side } from "@/lib/league/types";
import { InView } from "./InView";
import { SIDE_NAME, SideMark, SimBadge } from "./parts";

const RESULT_WORD: Record<FormResult, string> = { W: "won", D: "drew", L: "lost" };

export function FormStrip({ form, label }: { form: { result: FormResult; date?: string }[] | FormResult[]; label?: string }) {
  const list = (form as (FormResult | { result: FormResult; date?: string })[]).map((f) => (typeof f === "string" ? { result: f } : f));
  return (
    <span className="mc-form" role="img" aria-label={`${label ? `${label}, ` : ""}last ${list.length}: ${list.map((f) => RESULT_WORD[f.result]).join(", ") || "no games yet"}`}>
      {list.map((f, i) => (
        <span key={i} className={`mc-form-dot mc-form-${f.result}`} title={f.date ? `${fmtDate(f.date)}: ${RESULT_WORD[f.result]}` : RESULT_WORD[f.result]} aria-hidden>
          {f.result}
        </span>
      ))}
      {!list.length && <span className="muted small">–</span>}
    </span>
  );
}

export function FunCards({ cards, form, asOf }: { cards: SeasonCards; form: { playerId: string; side: Side; form: { result: FormResult; date: string }[] }[]; asOf?: string }) {
  const maxG = Math.max(1, ...cards.goldenBoot.map((x) => x.goals));
  const maxS = Math.max(1, ...cards.ironKeeper.map((x) => x.saves));
  return (
    <div className="mc-cards">
      <InView className="panel mc-card">
        <p className="label">Golden Boot</p>
        <ol className="mc-rank">
          {cards.goldenBoot.map((x, i) => (
            <li key={x.playerId} style={{ "--i": i } as React.CSSProperties}>
              <span>{playerName(x.playerId)}</span>
              <span className="mc-rank-bar"><span style={{ width: `${(x.goals / maxG) * 100}%` }} /></span>
              <b className="num">{x.goals}</b>
            </li>
          ))}
        </ol>
        {!cards.goldenBoot.length && <p className="muted small">No goals yet.</p>}
        <p className="small muted mc-card-foot">Goals{asOf ? ` up to ${fmtDate(asOf)}` : ""}. Assists break ties.</p>
      </InView>

      <InView className="panel mc-card">
        <p className="label">Scoring streak</p>
        {cards.streaks[0] ? (
          <>
            <p className="mc-card-big"><b className="num">{cards.streaks[0].best}</b> in a row</p>
            <p className="small" style={{ margin: 0 }}>{playerName(cards.streaks[0].playerId)}{cards.streaks[0].current === cards.streaks[0].best ? ", and still going" : ""}.</p>
            <ul className="mc-mini">
              {cards.streaks.slice(1, 4).map((x) => <li key={x.playerId}>{playerName(x.playerId)} <span className="num">{x.best}</span>{x.current ? <span className="muted"> (on {x.current})</span> : null}</li>)}
            </ul>
          </>
        ) : <p className="muted small">Nobody has scored yet.</p>}
        <p className="small muted mc-card-foot">Games in a row with a goal. Missing a Thursday doesn&apos;t break it.</p>
      </InView>

      <InView className="panel mc-card">
        <p className="label">Iron Keeper <SimBadge what="saves" /></p>
        {cards.ironKeeper[0] ? (
          <ol className="mc-rank">
            {cards.ironKeeper.map((x) => (
              <li key={x.playerId}>
                <span>{playerName(x.playerId)}</span>
                <span className="mc-rank-bar mc-rank-keeper"><span style={{ width: `${(x.saves / maxS) * 100}%` }} /></span>
                <b className="num">{x.saves}</b>
              </li>
            ))}
          </ol>
        ) : <p className="muted small">No saves yet.</p>}
        <p className="small muted mc-card-foot">Season saves, from everyone&apos;s turns in goal.</p>
      </InView>

      <InView className="panel mc-card">
        <p className="label">Hat-trick tracker</p>
        {cards.hatTricks.length ? (
          <ul className="mc-mini">
            {cards.hatTricks.map((h) => (
              <li key={`${h.playerId}-${h.matchId}`}>
                <b>{playerName(h.playerId)}</b> {h.goals > 3 ? `${h.goals} goals` : "hat-trick"} · <Link href={`/matches/${h.matchId}`}>{fmtDate(h.date)}</Link>
              </li>
            ))}
          </ul>
        ) : <p className="muted small">None yet. Someone has to be first.</p>}
        <p className="small muted mc-card-foot">{cards.hatTricks.length} this season.</p>
      </InView>

      {form.length > 0 && (
        <InView className="panel mc-card mc-card-wide">
          <p className="label">Form, last five</p>
          <div className="mc-form-grid">
            {(["A", "B"] as Side[]).map((s) => (
              <ul key={s} className="mc-form-list" aria-label={`${SIDE_NAME[s]} form`}>
                {form.filter((f) => f.side === s).map((f) => (
                  <li key={f.playerId}>
                    <span><SideMark side={s} /> {playerName(f.playerId)}</span>
                    <FormStrip form={f.form} label={playerName(f.playerId)} />
                  </li>
                ))}
              </ul>
            ))}
          </div>
          <p className="small muted mc-card-foot">Oldest on the left. W won, D drew, L lost, for the side they played on.</p>
        </InView>
      )}
    </div>
  );
}
