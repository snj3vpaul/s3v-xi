import { Icon } from "@/components/Icon";
import Link from "next/link";
import { playerName } from "@/config/club";
import { fmtDate, shortDate } from "@/lib/format";
import { REASON_ICON, REASON_LABEL } from "@/lib/league/absenceText";
import type { SquadNews } from "@/lib/league/squadNews";

/**
 * "Squad news": who to take out (away for the next gameweek), who's back to
 * pick, and trips coming up. Set by the admin; shown on the home page and on
 * My Team. Renders nothing when there's no news.
 */
export function SquadNewsPanel({ news, mine, link = false }: { news: SquadNews; mine?: ReadonlySet<string>; link?: boolean }) {
  const { match, away, back, later } = news;
  if (!match || (!away.length && !back.length && !later.length)) return null;
  const gw = match.gw ? `GW${match.gw}` : "the next match";
  return (
    <section className="squad-news" aria-labelledby="squad-news-h">
      <div className="squad-news-head">
        <h2 id="squad-news-h">Squad news</h2>
        <span className="muted">
          {gw} · {fmtDate(match.date)}
        </span>
        {link && (
          <Link className="text-link" href="/team">
            Update your seven <Icon name="arrow-right" />
          </Link>
        )}
      </div>
      <div className="squad-news-cols">
        {away.length > 0 && (
          <div className="squad-news-col is-out">
            <h3>Take out for {gw}</h3>
            <ul>
              {away.map((a) => (
                <li key={a.playerId} className={mine?.has(a.playerId) ? "is-mine" : undefined}>
                  <span className="squad-news-icon" aria-hidden="true">
                    {a.reason ? REASON_ICON[a.reason] : "⚑"}
                  </span>
                  <b>{playerName(a.playerId)}</b>
                  <span className="muted">
                    {a.reason ? REASON_LABEL[a.reason].toLowerCase() : "out this week"}
                    {a.until ? `, ${a.until}` : ""}
                    {a.note ? ` · ${a.note}` : ""}
                  </span>
                  {mine?.has(a.playerId) && <span className="squad-news-tag">in your seven</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {back.length > 0 && (
          <div className="squad-news-col is-back">
            <h3>Back and pickable</h3>
            <ul>
              {back.map((id) => (
                <li key={id}>
                  <span className="squad-news-icon" aria-hidden="true">✓</span>
                  <b>{playerName(id)}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
        {later.length > 0 && (
          <div className="squad-news-col is-later">
            <h3>Coming up</h3>
            <ul>
              {later.map((a) => (
                <li key={`${a.playerId}-${a.from}`}>
                  <span className="squad-news-icon" aria-hidden="true">
                    {a.reason ? REASON_ICON[a.reason] : "⚑"}
                  </span>
                  <b>{playerName(a.playerId)}</b>
                  <span className="muted">
                    from {shortDate(a.from)}
                    {a.until ? `, ${a.until}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
