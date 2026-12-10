"use client";
/**
 * Optional real numbers for the Match Centre. Anything left blank stays
 * simulated; anything typed replaces the simulated value for that field only.
 * No points effect.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { playerName } from "@/config/club";
import { fmtMinute } from "@/lib/league/matchClock";
import type { DetailSideStats, GoalEvent, MatchDetail, Side } from "@/lib/league/types";
import { api } from "./api";

const SIDE_NAME: Record<Side, string> = { A: "White", B: "Red" };
const SIDE_FIELDS: { key: keyof DetailSideStats; label: string; hint?: string }[] = [
  { key: "shots", label: "Shots", hint: "goals count" },
  { key: "onTarget", label: "On target", hint: "goals count" },
  { key: "saves", label: "Saves made", hint: "by their keepers" },
  { key: "possession", label: "Possession %" },
  { key: "passes", label: "Passes" },
  { key: "tackles", label: "Tackles" },
];

type Draft = {
  sides: Record<Side, Record<string, string>>;
  players: Record<string, { shots: string; saves: string }>;
  goalMinutes: Record<string, string>;
  shotLogComplete: boolean;
};

const str = (v: number | undefined) => (v == null ? "" : String(v));
const toNum = (v: string) => (v.trim() === "" ? undefined : Number(v));

export function DetailedStatsForm({
  matchId,
  teams,
  events,
  initial,
  hasShotLog,
}: {
  matchId: string;
  teams: Record<Side, string[]>;
  events: GoalEvent[];
  initial: MatchDetail | null;
  hasShotLog: boolean;
}) {
  const router = useRouter();
  const blank = (): Draft => ({
    sides: {
      A: Object.fromEntries(SIDE_FIELDS.map((f) => [f.key, str(initial?.sides?.A?.[f.key])])),
      B: Object.fromEntries(SIDE_FIELDS.map((f) => [f.key, str(initial?.sides?.B?.[f.key])])),
    },
    players: Object.fromEntries([...teams.A, ...teams.B].map((id) => [id, { shots: str(initial?.players?.[id]?.shots), saves: str(initial?.players?.[id]?.saves) }])),
    goalMinutes: Object.fromEntries(events.filter((e) => e.minute == null).map((e) => [e.id, str(initial?.goalMinutes?.[e.id])])),
    shotLogComplete: !!initial?.shotLogComplete,
  });
  const [d, setD] = useState<Draft>(blank);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const untimed = events.filter((e) => e.minute == null);

  async function save(clear = false) {
    setBusy(true);
    setMsg(null);
    try {
      const body = clear
        ? {}
        : {
            sides: Object.fromEntries((["A", "B"] as Side[]).map((s) => [s, Object.fromEntries(Object.entries(d.sides[s]).map(([k, v]) => [k, toNum(v)]))])),
            players: Object.fromEntries(Object.entries(d.players).map(([id, v]) => [id, { shots: toNum(v.shots), saves: toNum(v.saves) }])),
            goalMinutes: Object.fromEntries(Object.entries(d.goalMinutes).map(([id, v]) => [id, toNum(v)])),
            shotLogComplete: d.shotLogComplete,
          };
      await api(`/api/matchdays/${matchId}/detail`, "PUT", body);
      if (clear) setD({ ...blank(), sides: { A: {}, B: {} }, players: {}, goalMinutes: {}, shotLogComplete: false });
      setMsg({ ok: true, text: clear ? "Cleared. Everything is simulated again." : "Saved. The Match Centre now shows these as recorded." });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const num = (value: string, onChange: (v: string) => void, label: string, max = 999) => (
    <input type="number" inputMode="numeric" min={0} max={max} step={1} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="detail-input" placeholder="sim" />
  );

  return (
    <div className="stack">
      <p className="small muted" style={{ margin: 0 }}>
        Only if someone counted. Leave a box empty and the Match Centre keeps simulating it; fill it in and that number shows as recorded. Points never change.
      </p>
      <div className="table-wrap">
        <table className="detail-table">
          <thead><tr><th>Side</th>{SIDE_FIELDS.map((f) => <th key={f.key} className="r">{f.label}{f.hint && <span className="field-hint" style={{ marginTop: 0 }}>{f.hint}</span>}</th>)}</tr></thead>
          <tbody>
            {(["A", "B"] as Side[]).map((s) => (
              <tr key={s}>
                <th scope="row">{SIDE_NAME[s]}</th>
                {SIDE_FIELDS.map((f) => (
                  <td key={f.key} className="r">
                    {num(d.sides[s][f.key] ?? "", (v) => setD((x) => ({ ...x, sides: { ...x.sides, [s]: { ...x.sides[s], [f.key]: v } } })), `${SIDE_NAME[s]} ${f.label}`, f.key === "possession" ? 100 : 999)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <details>
        <summary style={{ cursor: "pointer" }}>Per player: shots and saves</summary>
        <div className="grid grid-2" style={{ marginTop: "0.6rem" }}>
          {(["A", "B"] as Side[]).map((s) => (
            <table key={s} className="detail-table">
              <thead><tr><th>{SIDE_NAME[s]}</th><th className="r">Shots</th><th className="r">Saves</th></tr></thead>
              <tbody>
                {teams[s].map((id) => (
                  <tr key={id}>
                    <th scope="row">{playerName(id)}</th>
                    <td className="r">{num(d.players[id]?.shots ?? "", (v) => setD((x) => ({ ...x, players: { ...x.players, [id]: { ...x.players[id], shots: v } } })), `${playerName(id)} shots`)}</td>
                    <td className="r">{num(d.players[id]?.saves ?? "", (v) => setD((x) => ({ ...x, players: { ...x.players, [id]: { ...x.players[id], saves: v } } })), `${playerName(id)} saves`)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      </details>

      {untimed.length > 0 && (
        <details open>
          <summary style={{ cursor: "pointer" }}>Goal minutes ({untimed.length} without one)</summary>
          <ul className="detail-minutes">
            {untimed.map((e) => (
              <li key={e.id}>
                <span>{SIDE_NAME[e.side]}: {playerName(e.scorerId)}{e.kind === "own_goal" ? " (own goal)" : ""}</span>
                {num(d.goalMinutes[e.id] ?? "", (v) => setD((x) => ({ ...x, goalMinutes: { ...x.goalMinutes, [e.id]: v } })), `Minute of ${playerName(e.scorerId)}'s goal`, 75)}
                {d.goalMinutes[e.id] && <span className="small muted">{fmtMinute(Number(d.goalMinutes[e.id]))}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}

      {hasShotLog && (
        <label className="row small" style={{ gap: "0.5rem" }}>
          <input type="checkbox" checked={d.shotLogComplete} onChange={(e) => setD((x) => ({ ...x, shotLogComplete: e.target.checked }))} />
          The live shot log caught every shot (use its totals instead of simulating them)
        </label>
      )}

      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => save(false)} disabled={busy}>Save detailed stats</button>
        {initial && <button type="button" className="btn btn-sm" onClick={() => save(true)} disabled={busy}>Clear all</button>}
        {msg && <span className={`small ${msg.ok ? "" : "neg"}`} role="status">{msg.text}</span>}
      </div>
    </div>
  );
}
