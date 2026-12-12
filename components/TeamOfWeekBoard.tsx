import { Icon } from "@/components/Icon";
import Link from "next/link";
import { POSITION_LABEL, isDropIn, type Position } from "@/config/club";
import { Jersey } from "@/components/Jersey";
import { DropInBadge } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import type { TeamOfWeek, TotwPick } from "@/lib/league/teamOfWeek";

/** Rows on the pitch, attack at the top. */
const ROWS: Position[] = ["ATT", "CAM", "CM", "DEF"];

const pts = (n: number) => `${n} ${Math.abs(n) === 1 ? "pt" : "pts"}`;

function haul(x: TotwPick): string {
  const bits = [x.goals ? `${x.goals}G` : "", x.assists ? `${x.assists}A` : "", x.motm ? "MOTM" : ""].filter(Boolean);
  return bits.join(" ");
}

function MiniCard({ x, star }: { x: TotwPick; star: boolean }) {
  return (
    <li className="totw-card">
      <div className="totw-panel">
        <Jersey side={x.side ?? "A"} size={74} className="totw-shirt" />
        {star && <span className="totw-star" title="Highest scorer of the seven">Star</span>}
      </div>
      <p className="totw-name">
        <Link href={`/squad#${x.id}`}>{x.name}</Link>
        {isDropIn(x.id) && <DropInBadge />}
      </p>
      <p className="totw-haul">
        <b>{x.points}</b> pts
        <span>{x.position}</span>
      </p>
    </li>
  );
}

/** One gameweek's seven on a printed pitch, with the same seven as a ranked list beside it. */
export function TeamOfWeekBoard({ team, matchLink = true }: { team: TeamOfWeek; matchLink?: boolean }) {
  const rows = ROWS.map((p) => ({ p, picks: team.byPosition[p] })).filter((r) => r.picks.length > 0);
  return (
    <div className="totw">
      <div className="totw-board">
        <div className="totw-head">
          <span>
            GW{team.gw} · {fmtDate(team.date)}
          </span>
          <span>{pts(team.total)} between them</span>
        </div>
        <div className="totw-pitch">
          <svg className="totw-lines" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
            <rect x="6" y="6" width="288" height="388" />
            <line x1="6" y1="200" x2="294" y2="200" />
            <circle cx="150" cy="200" r="40" />
            <rect x="80" y="6" width="140" height="56" />
            <rect x="80" y="338" width="140" height="56" />
          </svg>
          {rows.map((r) => (
            <ul key={r.p} className="totw-row" aria-label={POSITION_LABEL[r.p].many}>
              {r.picks.map((x) => (
                <MiniCard key={x.id} x={x} star={x.id === team.star?.id} />
              ))}
            </ul>
          ))}
        </div>
      </div>
      <div className="totw-side">
        <ol className="totw-list">
          {team.seven.map((x) => (
            <li key={x.id}>
              <span className="totw-list-name">{x.name}</span>
              <span className="totw-list-pos">{x.position}</span>
              <span className="totw-list-haul">{haul(x)}</span>
              <b>{x.points}</b>
            </li>
          ))}
        </ol>
        <p className="totw-note">
          The seven who banked the most points that night, in a shape a manager could have picked. Ties go to goals, then assists.
        </p>
        {matchLink && (
          <Link className="totw-more" href={`/matches/${team.matchId}`}>
            Match report <Icon name="arrow-up-right" />
          </Link>
        )}
      </div>
    </div>
  );
}
