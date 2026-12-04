import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/fraunces/full-italic.css";
import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { CLUB } from "@/config/club";
import { storageMode } from "@/lib/server/store";
import { currentUser } from "@/lib/server/session";
import { DeadlineBanner } from "@/components/DeadlineBanner";
import { Announcement } from "@/components/Announcement";
import { ANNOUNCEMENT, announceKey } from "@/config/announcement";
import { SERIES } from "@/config/schedule";
import { fmtKickoff, zonedToUtc } from "@/lib/league/schedule";
import { currentCaptain, currentSquad, nextDeadlineMatch } from "@/lib/league/ledger";
import { isFormationValid } from "@/lib/league/pick7";
import { getState } from "@/lib/server/store";
import type { TeamStatus } from "@/components/Nav";
import { MotionRoot } from "@/components/motion/MotionRoot";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import { ClubLoader } from "@/components/loader/ClubLoader";
import { LOADER_KEY } from "@/lib/client/loaderGate";

export const metadata: Metadata = {
  title: { default: `${CLUB.leagueName} | ${CLUB.tagline}`, template: `%s · ${CLUB.leagueName}` },
  description: "RSFC's in-house league: White vs Red every Thursday, points from the scoresheet, and a Pick 7 fantasy game with a double-points captain.",
  applicationName: CLUB.leagueName,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#F5F0E6", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, state] = await Promise.all([currentUser(), getState()]);
  // The nav's deadline clock: next Pick 7 deadline and where the user stands.
  const next = nextDeadlineMatch(state, new Date());
  const deadline = next ? { at: next.kickoffAt, label: fmtKickoff(next.kickoffAt, SERIES.timeZone) } : null;
  const squad = user ? currentSquad(user) : null;
  const status: TeamStatus = !user ? "guest" : !squad ? "none" : !isFormationValid(squad) ? "fix" : !currentCaptain(user) ? "no_captain" : "set";
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The loader plays once per visit (browser session), on whichever page someone lands: otherwise hide it before first paint. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(sessionStorage.getItem(${JSON.stringify(LOADER_KEY)})==="1")document.documentElement.classList.add("no-loader");if(localStorage.getItem(${JSON.stringify(announceKey(ANNOUNCEMENT.id))}))document.documentElement.dataset.announce="off"}catch(e){}`,
          }}
        />
        <noscript><style>{`.club-loader{display:none!important}`}</style></noscript>
      </head>
      <body>
        <ClubLoader />
        <a className="skip-link" href="#content">Skip to content</a>
        {storageMode === "memory" && (
          <div className="banner">
            <div className="wrap">
              Storage isn&apos;t configured — changes will be lost on the next deploy. Connect Upstash Redis (see README).
            </div>
          </div>
        )}
        <Nav userName={user?.name ?? null} deadline={deadline} status={status} />
        {user && Date.now() < zonedToUtc(ANNOUNCEMENT.until, "23:59", SERIES.timeZone).getTime() && (
          <Announcement
            id={ANNOUNCEMENT.id}
            title={ANNOUNCEMENT.title}
            body={ANNOUNCEMENT.body}
            href={ANNOUNCEMENT.href}
            linkText={ANNOUNCEMENT.linkText}
          />
        )}
        <DeadlineBanner user={user} />
        <div id="content" tabIndex={-1}>{children}</div>
        <MotionRoot />
        <Analytics />
        <footer className="site">
          <div className="wrap footer-grid">
            <p>
              <b>{CLUB.leagueName}</b>
              <br />
              Free to play, for the club, by the club. Points are bragging rights only. Every figure comes from the match-day
              scorecards RSFC admins enter.
            </p>
            <nav aria-label="Footer">
              <Link href="/rules">Rules</Link>
              <Link href="/matches">Matches</Link>
              <Link href="/stats">Stats</Link>
              <Link href="/admin" className="footer-admin">Admin sign-in</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
