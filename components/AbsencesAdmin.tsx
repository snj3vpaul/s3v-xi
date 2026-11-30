"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";
import { POSITIONS, POSITION_LABEL, ROSTER, playerName } from "@/config/club";
import { shortDate } from "@/lib/format";
import { REASON_ICON, REASON_LABEL } from "@/lib/league/absenceText";
import type { Absence, AbsenceReason } from "@/lib/league/types";

type Fixture = { id: string; date: string; gw: number };

/** Club-local "today" as YYYY-MM-DD. */
const today = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
/** "GW11, GW12" or, for long runs, "GW11 onwards (29 match days)". */
const gwList = (fs: { gw: number }[], open: boolean) =>
  fs.length > 4 ? `GW${fs[0].gw} onwards (${fs.length} match days${open ? " so far" : ""})` : fs.map((f) => `GW${f.gw}`).join(", ");
const dayBefore = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

/**
 * Admin: who's away (travelling, injured…) and for how long. Managers see it as
 * Squad news (home + My Team) and as ✈/✚ flags on the picker.
 */
export function AbsencesAdmin({ absences, fixtures, timeZone }: { absences: Absence[]; fixtures: Fixture[]; timeZone: string }) {
  const router = useRouter();
  const now = today(timeZone);
  const [playerId, setPlayerId] = useState("");
  const [reason, setReason] = useState<AbsenceReason>("travel");
  const [from, setFrom] = useState(now);
  const [until, setUntil] = useState("");
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const misses = (a: { from: string; until: string | null }) => fixtures.filter((f) => f.date >= a.from && (!a.until || f.date <= a.until) && f.date >= now);
  const preview = from ? misses({ from, until: open ? null : until || from }) : [];
  const current = useMemo(() => absences.filter((a) => !a.until || a.until >= now).sort((a, b) => a.from.localeCompare(b.from)), [absences, now]);
  const past = absences.length - current.length;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      router.refresh();
      return true;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(() => api("/api/admin/absences", "POST", { playerId, reason, from, until: open ? null : until || from, note }));
          if (ok) {
            setPlayerId("");
            setNote("");
            setUntil("");
            setOpen(false);
          }
        }}
      >
        <div className="grid grid-2">
          <div className="field">
            <label htmlFor="ab-player">Player</label>
            <select id="ab-player" value={playerId} onChange={(e) => setPlayerId(e.target.value)} required>
              <option value="">Choose…</option>
              {POSITIONS.map((pos) => (
                <optgroup key={pos} label={POSITION_LABEL[pos].many}>
                  {ROSTER.filter((p) => p.position === pos).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
              ))}
              {ROSTER.some((p) => !p.position) && (
                <optgroup label="Other">
                  {ROSTER.filter((p) => !p.position).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
          <div className="field">
            <span className="label">Why</span>
            <div className="row" role="group" aria-label="Reason">
              {(["travel", "injury", "personal"] as const).map((r) => (
                <button key={r} type="button" className="chip" aria-pressed={reason === r} onClick={() => setReason(r)}>
                  <span aria-hidden="true">{REASON_ICON[r]}</span> {REASON_LABEL[r]}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="ab-from">First day away</label>
            <input id="ab-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="ab-until">Last day away</label>
            <input id="ab-until" type="date" value={open ? "" : until} min={from} disabled={open} onChange={(e) => setUntil(e.target.value)} />
            <label className="small" style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
              <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} /> Until further notice
            </label>
          </div>
        </div>
        <div className="field">
          <label htmlFor="ab-note">Note for managers (optional)</label>
          <input id="ab-note" type="text" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Back for the Christmas game" />
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          {preview.length
            ? `Misses ${preview.length > 4 ? gwList(preview, open) : preview.map((f) => `GW${f.gw} (${shortDate(f.date)})`).join(", ")}${open ? ", until you mark them back" : ""}.`
            : "No upcoming match days fall in these dates."}
        </p>
        {err && <div className="alert alert-error">{err}</div>}
        <div className="row">
          <button className="btn btn-primary" disabled={busy || !playerId}>
            Mark away
          </button>
        </div>
      </form>

      {current.length > 0 ? (
        <ul className="absence-list">
          {current.map((a) => {
            const m = misses(a);
            const yesterday = dayBefore(now);
            return (
              <li key={a.id}>
                <span className="absence-icon" aria-hidden="true">
                  {REASON_ICON[a.reason]}
                </span>
                <div className="absence-what">
                  <span>
                    <b>{playerName(a.playerId)}</b> {REASON_LABEL[a.reason].toLowerCase()}, {shortDate(a.from)} – {a.until ? shortDate(a.until) : "further notice"}
                    {a.note && <span className="muted"> · {a.note}</span>}
                  </span>
                  <span className="small muted">{m.length ? `Misses ${gwList(m, !a.until)}` : "No upcoming match days"}</span>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busy}
                    title="They're back: ends the absence yesterday (or removes it if it hasn't started)"
                    onClick={() =>
                      run(() =>
                        a.from > yesterday
                          ? api(`/api/admin/absences/${a.id}`, "DELETE")
                          : api(`/api/admin/absences/${a.id}`, "PUT", { playerId: a.playerId, reason: a.reason, from: a.from, until: yesterday, note: a.note }),
                      )
                    }
                  >
                    Back now
                  </button>
                  <button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={() => run(() => api(`/api/admin/absences/${a.id}`, "DELETE"))}>
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="small muted" style={{ margin: 0 }}>Nobody is marked away.</p>
      )}
      {past > 0 && <p className="small muted" style={{ margin: 0 }}>{past} past absence{past === 1 ? "" : "s"} kept in the audit log.</p>}
    </div>
  );
}
