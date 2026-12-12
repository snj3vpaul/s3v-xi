import { Icon } from "@/components/Icon";
import type { Metadata } from "next";
import Link from "next/link";
import { playerName } from "@/config/club";
import { fmtDate } from "@/lib/format";
import type { AuditEntry } from "@/lib/league/types";
import { currentSquad } from "@/lib/league/ledger";
import { isAdmin } from "@/lib/server/auth";
import { getState, storageMode } from "@/lib/server/store";
import { AdminLogin, AdminLogout } from "@/components/AdminLogin";
import { DeleteMatchDay, NewMatchDay } from "@/components/NewMatchDay";
import { SettingsForm } from "@/components/SettingsForm";
import { UsersAdmin } from "@/components/UsersAdmin";
import { AbsencesAdmin } from "@/components/AbsencesAdmin";
import { gameweeks } from "@/lib/league/gameweeks";
import { emailConfigured } from "@/lib/server/email";
import { SERIES } from "@/config/schedule";
import { fmtKickoff } from "@/lib/league/schedule";
import { Kicker } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin" };

const ACTION: Record<AuditEntry["action"], string> = {
  "matchday.create": "Match day created",
  "matchday.delete": "Match day deleted",
  "matchday.attendance": "Attendance updated",
  "draw.create": "Teams drawn",
  "draw.reset": "Draw reset",
  "teams.set": "Team sheet set",
  "selection.submit": "Pick 7 submitted",
  "squad.update": "Pick 7 team changed",
  "squad.clear": "Pick 7 team removed",
  "chip.play": "Pick 7 chip played",
  "chip.cancel": "Pick 7 chip cancelled",
  "availability.set": "Availability changed",
  "absence.set": "Away dates set",
  "absence.delete": "Away dates removed",
  "fixtures.create": "Weekly fixtures created",
  "user.signup": "Account created",
  "user.update": "Account updated",
  "user.reset": "Password reset by admin",
  "user.delete": "Account deleted",
  "reminders.sent": "Reminder emails sent",
  "scorecard.create": "Scorecard published",
  "scorecard.correct": "Scorecard corrected",
  "scorecard.tags": "Goal types tagged",
  "shots.remove": "Shot removed",
  "clock.set": "Match clock restarted",
  "detail.set": "Detailed stats entered",
  "settings.update": "Settings changed",
};

export default async function AdminPage() {
  const admin = await isAdmin();
  if (!admin)
    return (
      <main className="wrap stack-lg">
        <header className="stack">
          <Kicker label="Club admins" no="Admin" />
          <h1>Admin <em>mode.</em></h1>
          <p className="lede">Enter each week's team sheet and scorecard. Ask the club for the passcode.</p>
        </header>
        <AdminLogin />
      </main>
    );

  const state = await getState();
  // Upcoming fixtures first (soonest at the top), then played ones (latest first).
  const matchDays = [
    ...state.matchDays.filter((m) => m.status !== "played").sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt)),
    ...state.matchDays.filter((m) => m.status === "played").sort((a, b) => b.kickoffAt.localeCompare(a.kickoffAt)),
  ];
  const dateOf = new Map(state.matchDays.map((m) => [m.id, m.date]));
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const userNames = new Map(state.users.map((u) => [u.id, u.name]));

  return (
    <main className="wrap stack-lg">
      <header className="stack">
        <Kicker label="Club admins" no="Admin" />
        <div className="row spread">
          <h1>Admin <em>mode.</em></h1>
          <span className="row">
            <a className="btn btn-sm" href="/api/export">Export JSON backup</a>
            <AdminLogout />
          </span>
        </div>
        <p className="small muted">
          Storage: {storageMode === "redis" ? "Upstash Redis (persistent)" : storageMode === "file" ? "local file .data/rsfc-league.json" : "memory only — not persistent!"}
          {state.demo && " · DEMO DATA loaded (npm run seed:demo). Delete .data/rsfc-league.json to start the real season."}
        </p>
      </header>

      <section className="panel stack">
        <div className="row spread">
          <h2>Tonight&apos;s match</h2>
          <Link className="btn btn-primary" href="/admin/update-match">Team sheet &amp; score <Icon name="arrow-right" /></Link>
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          Bookmark <b>/admin/update-match</b> on your phone. It always opens the right match: tonight&apos;s after kick-off, otherwise the next one.
        </p>
      </section>

      <section className="panel stack" id="away">
        <h2>Away &amp; travelling</h2>
        <p className="muted small" style={{ margin: 0 }}>
          Tell managers who&apos;s away and for how long. It shows as Squad news on the home page and My Team, flags the player on the
          picker, and warns anyone who has them in their seven. It never changes points.
        </p>
        <AbsencesAdmin
          absences={state.absences ?? []}
          fixtures={gameweeks(state.matchDays).map((g) => ({ id: g.match.id, date: g.match.date, gw: g.n }))}
          timeZone={SERIES.timeZone}
        />
      </section>

      <section className="panel">
        <h2>Extra match day</h2>
        <p className="muted small">
          The weekly Thursday 10 pm fixtures are created automatically until {fmtDate(SERIES.end)}. Use this for a one-off extra game; delete a week below if it&apos;s called off.
        </p>
        <NewMatchDay defaultDate={today} />
      </section>

      <section className="panel">
        <h2>Match days</h2>
        {matchDays.length ? (
          <div className="table-wrap" style={{ marginTop: "0.5rem" }}>
            <table>
              <thead><tr><th>Date</th><th>Status</th><th className="r hide-sm">Players</th><th /></tr></thead>
              <tbody>
                {matchDays.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <Link href={`/matches/${m.id}`}>{m.label || fmtDate(m.date)}</Link>
                      <div className="small muted">{fmtKickoff(m.kickoffAt, SERIES.timeZone)}{m.seriesId ? " · weekly" : ""}</div>
                    </td>
                    <td>
                      {m.status === "played" ? `Played${m.scorecardVersion > 1 ? ` · v${m.scorecardVersion}` : ""}` : m.draw ? "Teams set" : "Open"}
                    </td>
                    <td className="r hide-sm">{m.attendees.length}</td>
                    <td>
                      <span className="row" style={{ justifyContent: "flex-end" }}>
                        <Link className={`btn btn-sm${m.draw ? " btn-primary" : ""}`} href={`/admin/match/${m.id}`}>
                          {m.scorecardAt ? "Correct" : m.draw ? "Scorecard" : "Team sheet"}
                        </Link>
                        {!m.scorecardAt && <DeleteMatchDay id={m.id} />}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">None yet.</p>
        )}
      </section>

      <section className="panel stack">
        <div className="panel-head">
          <h2>Accounts ({state.users.length})</h2>
          <span className="small muted">
            Reminder emails: {emailConfigured() ? "on (Resend configured)" : "off — set RESEND_API_KEY"} · Sign-up code: {process.env.SIGNUP_CODE ? "required" : "not required"}
          </span>
        </div>
        <UsersAdmin
          users={state.users.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            player: u.playerId ? playerName(u.playerId) : null,
            hasTeam: currentSquad(u) !== null,
            reminders: u.emailReminders,
            createdAt: u.createdAt,
          }))}
        />
      </section>

      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <section className="panel">
          <h2>Settings</h2>
          <div style={{ marginTop: "0.75rem" }}>
            <SettingsForm settings={state.settings} />
          </div>
        </section>
        <section className="panel">
          <h2>Audit log</h2>
          <p className="small muted">Every change, newest first. Corrections keep the previous version.</p>
          <ul className="small stack" style={{ listStyle: "none", padding: 0, margin: "0.5rem 0 0", maxHeight: 520, overflowY: "auto" }}>
            {[...state.audit].reverse().slice(0, 80).map((a) => (
              <li key={a.id} style={{ borderBottom: "1px solid var(--line-soft)", paddingBottom: "0.4rem" }}>
                <div className="row spread">
                  <b>{ACTION[a.action]}</b>
                  <span className="muted">{new Date(a.at).toLocaleString("en-CA", { timeZone: "America/Toronto", dateStyle: "short", timeStyle: "short" })}</span>
                </div>
                <div className="muted">
                  {a.actor === "admin" ? "Admin" : a.actor === "system" ? "System" : a.actor.startsWith("user:") ? (userNames.get(a.actor.slice(5)) ?? "Former member") : playerName(a.actor.replace("player:", ""))}
                  {a.matchId && dateOf.get(a.matchId) ? ` · ${fmtDate(dateOf.get(a.matchId)!)}` : ""}
                  {a.reason ? ` · “${a.reason}”` : ""}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
