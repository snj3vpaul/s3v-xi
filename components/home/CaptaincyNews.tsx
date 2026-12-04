"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getPlayer, playerName, POSITION_LABEL } from "@/config/club";
import { Jersey } from "@/components/Jersey";
import type { Side } from "@/lib/league/types";
import type { CaptaincyNews as News } from "@/lib/league/captaincy";

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
const teamWord = (n: number) => (n === 1 ? "team" : "teams");

const POLL_MS = 20_000;

/**
 * "This week in Pick 7" strip, live for the open gameweek: the
 * most-selected player, how many sevens have them and how many give them the
 * armband, plus the gameweek's most-captained player. Refreshes every 20 s
 * while visible and on focus, so a saved change shows without a reload.
 * Pure CSS motion; static under reduced motion.
 */
export function CaptaincyNews({ news: initial, sides = {} }: { news: News; sides?: Record<string, Side> }) {
  const [news, setNews] = useState(initial);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch("/api/pick7/news", { cache: "no-store" });
        const j = (await r.json()) as { news: News | null };
        if (alive && j.news) setNews(j.news);
      } catch {}
    };
    const t = window.setInterval(load, POLL_MS);
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  const { playerId, teams, selectedBy, captainedBy, seasonArmbands, gw, topCaptain, board } = news;
  const gwLabel = gw ? `GW${gw}` : "this week";
  const capName = topCaptain ? playerName(topCaptain.playerId) : null;
  const name = playerName(playerId);
  const pos = getPlayer(playerId)?.position;
  const sel = pct(selectedBy, teams);

  const ticker = [
    `${name} is in ${selectedBy} of ${teams} ${teamWord(teams)} for ${gwLabel}`,
    `Selected by ${sel}% of managers`,
    ...(topCaptain && capName ? [`${gwLabel}'s most-captained: ${capName} (${topCaptain.count} ${topCaptain.count === 1 ? "armband" : "armbands"})`] : []),
    ...board.filter((b) => b.playerId !== playerId).slice(0, 3).map((b) => `${playerName(b.playerId)} in ${pct(b.selectedBy, teams)}% of teams`),
    `${captainedBy} ${captainedBy === 1 ? "manager hands" : "managers hand"} ${name} the armband`,
    seasonArmbands > 0 ? `${seasonArmbands} armband${seasonArmbands === 1 ? "" : "s"} worn this season` : "First armbands go on at kick-off",
    "Captains score double. Choose wisely.",
    "Respect · No hard fouls · A fun 60 minutes",
  ];

  return (
    <section className="news theme-night" aria-labelledby="news-headline">
      <div className="wrap news-inner">
        <div className="news-flag">
          <span className="news-pill"><span className="news-dot" aria-hidden="true" />This week in Pick 7</span>
          <span className="news-desk">{gwLabel} · updates as sevens are saved</span>
        </div>

        <div className="news-story">
          <Jersey side={sides[playerId] ?? "A"} size={56} mark={name.charAt(0).toUpperCase()} className="news-jersey" />
          <div className="news-copy">
            <h2 id="news-headline" className="news-headline">
              <b className="num">{selectedBy}</b> of <b className="num">{teams}</b> {teamWord(teams)} have selected <em>{name}</em> for {gwLabel}, the
              most-picked player
            </h2>
            <dl className="news-stats">
              <div><dt>Selected by</dt><dd className="num">{sel}%</dd></div>
              <div><dt>Captain in</dt><dd className="num">{captainedBy}<small>/{teams}</small></dd></div>
              {topCaptain && topCaptain.playerId !== playerId && (
                <div><dt>Most captained</dt><dd>{capName} <small className="num">{topCaptain.count}</small></dd></div>
              )}
              <div><dt>Season armbands</dt><dd className="num">{seasonArmbands}</dd></div>
              {pos && <div><dt>Position</dt><dd>{POSITION_LABEL[pos].one}</dd></div>}
            </dl>
          </div>
          <Link className="news-cta text-link" href="/team">Pick your seven <span aria-hidden="true">→</span></Link>
        </div>
      </div>

      <div className="news-ticker" aria-hidden="true">
        <div className="news-track">
          {[0, 1].map((copy) => (
            <ul key={copy}>
              {ticker.map((t, i) => (
                <li key={i}><span className="news-sep">C</span>{t}</li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
