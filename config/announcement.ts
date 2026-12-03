/**
 * The site-wide announcement strip. Change `id` for a new announcement (so
 * people who dismissed the old one see it), and `until` to stop showing it.
 */
export const ANNOUNCEMENT = {
  id: "formation-ranges-2026-12-03",
  /** Shown until the end of this club-local date. */
  until: "2026-12-10",
  title: "Pick 7 is more flexible",
  body: "with rolling subs everyone plays everywhere, so your seven no longer needs exactly 2-2-1-2. Any shape works with 1–3 defenders, 1–3 CMs, up to 2 CAMs and 1–3 attackers. Your current seven still counts.",
  href: "/team",
  linkText: "Change your seven",
} as const;
