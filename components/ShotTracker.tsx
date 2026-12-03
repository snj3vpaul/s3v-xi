"use client";
import { useState } from "react";
import { playerName } from "@/config/club";
import type { ShotEvent, ShotOutcome, Side } from "@/lib/league/types";
import { SHOT_LABEL } from "@/lib/league/shotStats";
import { fmtMinute } from "@/lib/league/matchClock";
import { api } from "./api";

const TEAM: Record<Side, string> = { A: "White", B: "Red" };
const OTHER: Record<Side, Side> = { A: "B", B: "A" };


/**
 * Live tally for the scorekeeper: one panel per attacking side with three big
 * buttons. Who took the shot (and who saved it) is optional: tap a name first
 * if you remember, or just tap the button. Goals go on the scorecard as usual
 * and count as shots on target in the stats. No points effect.
 */
export function ShotTracker({
  matchId,
  teams,
  floater,
  initial,
}: {
  matchId: string;
  teams: Record<Side, string[]>;
  floater: string | null;
  initial: ShotEvent[];
}) {
  const [shots, setShots] = useState(initial);
  const [shooter, setShooter] = useState<Record<Side, string | null>>({ A: null, B: null });
  const [keeper, setKeeper] = useState<Record<Side, string | null>>({ A: null, B: null });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const squad = (side: Side) => [...teams[side], ...(floater && !teams[side].includes(floater) ? [floater] : [])];

  const log = async (side: Side, outcome: ShotOutcome) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ shots: ShotEvent[] }>(`/api/matchdays/${matchId}/shots`, "POST", {
        side,
        outcome,
        shooterId: shooter[side],
        keeperId: outcome === "saved" ? keeper[side] : null,
      });
      setShots(r.shots);
      setShooter((x) => ({ ...x, [side]: null }));
      setKeeper((x) => ({ ...x, [side]: null }));
      const min = r.shots.at(-1)?.minute;
      setFlash(`${TEAM[side]}: ${SHOT_LABEL[outcome].button.toLowerCase()} logged${min ? ` at ${fmtMinute(min)}` : ""}`);
      window.setTimeout(() => setFlash(null), 1600);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const undo = async (id: string) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ shots: ShotEvent[] }>(`/api/matchdays/${matchId}/shots?shot=${encodeURIComponent(id)}`, "DELETE");
      setShots(r.shots);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const tally = (side: Side) => {
    const mine = shots.filter((s) => s.side === side);
    return { shots: mine.length, on: mine.filter((s) => s.outcome !== "off").length, saved: mine.filter((s) => s.outcome === "saved").length };
  };

  const recent = [...shots].reverse().slice(0, 8);

  return (
    <div className="stack shot-tracker">
      <p className="small muted" style={{ margin: 0 }}>
        Tap as it happens. Names are optional: tap one first if you saw who it was. Goals still go on the scorecard below and count as
        shots on target. No offside in our games, so there&apos;s nothing to log for it. None of this changes points.
      </p>
      <div className="shot-sides">
        {(["A", "B"] as const).map((side) => {
          const t = tally(side);
          return (
            <section key={side} className={`shot-side shot-${side}`} aria-label={`${TEAM[side]} shooting`}>
              <header className="shot-head">
                <span><span className={`bib bib-${side}`} aria-hidden="true" /> <b>{TEAM[side]}</b> attacking</span>
                <span className="small num muted">{t.shots} {t.shots === 1 ? "shot" : "shots"} · {t.on} on target · {t.saved} saved</span>
              </header>
              <p className="shot-label">Who shot? <span className="muted">(optional)</span></p>
              <div className="shot-names" role="group" aria-label={`${TEAM[side]} shooter`}>
                {squad(side).map((id) => (
                  <button key={id} type="button" className={`shot-name${shooter[side] === id ? " is-on" : ""}`} aria-pressed={shooter[side] === id} onClick={() => setShooter((x) => ({ ...x, [side]: x[side] === id ? null : id }))}>
                    {playerName(id)}
                  </button>
                ))}
              </div>
              <details className="shot-keeper">
                <summary className="shot-label">Saved by <span className="muted">(optional, for Save)</span>{keeper[side] ? `: ${playerName(keeper[side]!)}` : ""}</summary>
                <div className="shot-names" role="group" aria-label={`${TEAM[OTHER[side]]} keeper`}>
                  {squad(OTHER[side]).map((id) => (
                    <button key={id} type="button" className={`shot-name${keeper[side] === id ? " is-on" : ""}`} aria-pressed={keeper[side] === id} onClick={() => setKeeper((x) => ({ ...x, [side]: x[side] === id ? null : id }))}>
                      {playerName(id)}
                    </button>
                  ))}
                </div>
              </details>
              <div className="shot-buttons">
                {(["off", "on", "saved"] as const).map((o) => (
                  <button key={o} type="button" className={`btn shot-btn shot-btn-${o}`} disabled={busy} title={SHOT_LABEL[o].hint} onClick={() => log(side, o)}>
                    {SHOT_LABEL[o].button}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <p className="small" role="status" aria-live="polite" style={{ margin: 0, minHeight: "1.2em" }}>
        {err ? <span className="neg">{err}</span> : flash}
      </p>
      {recent.length > 0 && (
        <ul className="shot-log">
          {recent.map((s) => (
            <li key={s.id}>
              <span className={`bib bib-${s.side}`} aria-hidden="true" />
              <span>
                {s.shooterId ? playerName(s.shooterId) : TEAM[s.side]}: {SHOT_LABEL[s.outcome].line}
                {s.outcome === "saved" && s.keeperId ? ` by ${playerName(s.keeperId)}` : ""}
              </span>
              <span className="muted small num">
                {s.minute ? fmtMinute(s.minute) : new Date(s.at).toLocaleTimeString("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit" })}
              </span>
              <button type="button" className="btn btn-sm" disabled={busy} onClick={() => undo(s.id)} aria-label="Remove this shot">
                Undo
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
