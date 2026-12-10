# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** players and regulars of one local club league. They turn up to a weekly match, get on the scoresheet, and before kick-off pick a fantasy side of their own clubmates. The point is dressing-room bragging rights.
- **Secondary:** club admins who enter the match-day scoresheets, post teams and record availability (`/admin`).
- **Typical use:** checking the deadline, the teams sheet, last week's result and the table, often on a phone around match night.

## Product Purpose

A free fantasy football game built on a club's own weekly matches. Points come from the real match-day scoresheet, not from a pro league. Success means the club's regulars pick a side every week and argue about the table on the way to the next game.

## Positioning

The fantasy game is about the players you actually play with. People are scored for turning up, taking their turn in goal, fair play and the scoresheet itself. A global fantasy platform can't copy that, because it has no access to your club's Thursday night.

## Operating Context

Observed on the live site (https://s3v-xi.vercel.app), Dec 10, 2026:

- **Weekly cycle:** White vs Red every Thursday. The hat splits whoever turns up into two teams, teams are posted before kick-off, and Pick 7 locks at kick-off. Picks carry over until changed.
- **Routes:** `/` (home), `/team`, `/matches` and match reports, `/table`, `/dashboard`, `/stats` (season charts), `/squad` (player webs), `/rules`, `/join`, `/login`, `/admin`.
- **Joining:** needs a club code pinned in the club group chat. An account can optionally be linked to a player card.
- **Calendar:** fixtures are available as a subscribable feed (`/calendar.ics`, webcal, Google Calendar).
- **Squad news:** players listed as travelling or injured, with return dates.

## Capabilities and Constraints

- **Scoring (from `/rules`):**
  - Goal: +4 to +6 by position (DEF +6, CM/CAM +5, ATT +4).
  - Assist +2. Own goal −2.
  - Man of the Match: +4, one per team.
  - Winning side: +3.
  - Fair play: +1. Missed rotation: −2.
  - Defensive bonus: defenders up to +4, CMs up to +2.
  - Captain ×2, with the vice-captain as fallback. One bench sub.
  - Chips: Triple Captain and Bench Boost, 2 of each per season.
  - Older match days keep the rules they were played under.
- **Pick 7:**
  - Any seven from the 27-player squad: 1–3 DEF, 1–3 CM, up to 2 CAM, 1–3 ATT.
  - 19 legal formations.
  - 14★ star budget. Player star ratings move weekly with ownership.
- **Player cards:** each player has a rating and a six-skill web. Neither affects points or Pick 7.
- **Terminology in use:** Pick 7, gameweek (GW), armband, drop-in, scoresheet, match day, Thursday.
- **History:** S3V XI was a grassroots fantasy cricket app (15-player squad, starting XI, CricHeroes scorecards). It was migrated to RSFC League, a soccer game (see `MIGRATION.md`). Where the contributor brief still says "S3V XI", "eleven" or "Your league. Your eleven.", it describes the old cricket product. The current product is RSFC League, Pick 7, "Your club. Your seven.", for one club's in-house league.
- **Demo data:** example seasons come from `npm run seed:demo`, which sets a `demo` flag on the league state. Admin shows "DEMO DATA loaded" when it's set, and the public example season is reached by explicit "example" links (`/stats?example=demo`). Real seasons use admin-entered scoresheets.

## Brand Commitments

Binding, from the contributor brief:

- **Editorial sportswear identity.** It reads like a print matchday programme crossed with a fashion lookbook, not a SaaS dashboard. That means:
  - oversized headlines with italic emphasis
  - monospace uppercase micro-labels
  - numbered section indexes
  - `↗` / `↓` directional links
  - high-contrast type and generous negative space
- **Typefaces in production:** Fraunces (display), Manrope (text), JetBrains Mono (labels). Don't replace them.
- **Voice:** short, declarative, grounded, slightly deadpan, at club scale. Examples on the site:
  - "Turn up. Pull on a bib. Get on the scoresheet."
  - "Simple numbers. No black boxes."
  - "Points are bragging rights only."
- **Banned:**
  - Visual: gradients and glow, glassmorphism, emoji as UI, SaaS page skeletons, arbitrary hover lift or scroll-reveal, and unrequested modals, toggles or banners.
  - Copy: the brief's list of banned words, fake social proof, and exclamation marks in marketing copy.
- **Change discipline:** improve the existing product rather than redesign it. Don't add unrequested features or restyle anything outside the task.

## Evidence on Hand

- **Real club data on the live site:** results (e.g. Dec 3, White 10–5 Red), the season table, player names, ratings, Pick 7 selection percentages and squad availability.
- **Stated provenance (site footer):** "Every figure comes from the match-day scorecards RSFC admins enter."
- **None exists:** third-party verified data, user counts, testimonials and press. Don't invent any.
- **Sources:** the live site (inspected Dec 10, 2026) and this repository at commit `3428c30`.

## Product Principles

1. **The scoresheet is the source of truth.** Every number shows where it came from, and nothing is presented as verified third-party data.
2. **Demo data is never passed off as real.**
3. **Club scale, not platform scale.** It's free, for the club, by the club. Write for teammates, not for a market.
4. **Rules stay readable.** Any score can be traced back to the rule that produced it.
5. **Showing up counts.** Fair play, rotation and attendance are scored alongside goals.

## Accessibility & Inclusion

No formal standard confirmed. The live site already has a skip link, table views for charts and tap-to-reveal values. Keep those working.
