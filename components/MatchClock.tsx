"use client";
import { useEffect, useRef, useState } from "react";
import { CLOCK_LIMIT_MINUTES, MATCH_MINUTES, fmtMinute } from "@/lib/league/matchClock";
import { api } from "./api";

const TZ = "America/Toronto";
const two = (n: number) => String(n).padStart(2, "0");

/**
 * The live match clock on the admin match page. It starts by itself at the
 * fixture's kick-off (10 pm), whenever the page happens to be open; nobody has
 * to press start. If the game really kicked off late, "We kicked off now"
 * restarts it from that moment for everyone. Uses the server's time, so a
 * phone with a wrong clock still shows the right minute.
 */
export function MatchClock({
  matchId,
  kickoffAt,
  clockStartedAt: initialStart,
  serverNow,
  canRestart,
}: {
  matchId: string;
  kickoffAt: string;
  clockStartedAt: string | null;
  serverNow: number;
  canRestart: boolean;
}) {
  const skew = useRef<number | null>(null);
  const [start, setStart] = useState(initialStart);
  const [now, setNow] = useState(serverNow);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (skew.current === null) skew.current = serverNow - Date.now();
    const tick = () => setNow(Date.now() + (skew.current ?? 0));
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [serverNow]);

  const startMs = new Date(start ?? kickoffAt).getTime();
  const ms = now - startMs;
  const minute = Math.floor(ms / 60_000) + 1;
  const before = ms < 0;
  const over = minute > CLOCK_LIMIT_MINUTES;

  const restart = async (fromNow: boolean) => {
    if (fromNow && !window.confirm("Restart the clock from right now? Shots already logged keep their minutes.")) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ clockStartedAt: string | null }>(`/api/matchdays/${matchId}/clock`, "PUT", { now: fromNow });
      setStart(r.clockStartedAt);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  let big: string;
  let sub: string;
  if (before) {
    const s = Math.ceil(-ms / 1000);
    big = s >= 3600 ? `${Math.floor(s / 3600)}h ${two(Math.floor((s % 3600) / 60))}m` : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
    sub = `to kick-off · starts by itself at ${new Date(startMs).toLocaleTimeString("en-CA", { timeZone: TZ, hour: "numeric", minute: "2-digit" })}`;
  } else if (over) {
    big = "FT";
    sub = "Full time. Shots logged now get no minute.";
  } else {
    const secs = Math.floor(ms / 1000) % 60;
    big = fmtMinute(minute);
    sub = `${two(Math.floor(ms / 60_000))}:${two(secs)} played${minute > MATCH_MINUTES ? " · past 11 pm" : ""}`;
  }
  const pct = before ? 0 : Math.min(100, (ms / (MATCH_MINUTES * 60_000)) * 100);

  return (
    <section className={`match-clock${before ? " is-before" : over ? " is-over" : " is-live"}`} aria-label="Match clock">
      <div className="mc-main">
        {!before && !over && <span className="mc-dot" aria-hidden="true" />}
        <span className="mc-big num" aria-live="off">{big}</span>
        <span className="mc-sub small">{sub}</span>
      </div>
      <div className="mc-track" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
      {canRestart && (
        <div className="row" style={{ gap: "0.5rem" }}>
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => restart(true)}>
            We kicked off now
          </button>
          {start && (
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => restart(false)}>
              Back to {new Date(kickoffAt).toLocaleTimeString("en-CA", { timeZone: TZ, hour: "numeric", minute: "2-digit" })}
            </button>
          )}
          {start && (
            <span className="small muted">
              Restarted at {new Date(start).toLocaleTimeString("en-CA", { timeZone: TZ, hour: "numeric", minute: "2-digit" })}
            </span>
          )}
        </div>
      )}
      {err && <span className="small neg" role="status">{err}</span>}
    </section>
  );
}
