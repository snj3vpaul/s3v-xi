# Version history

One version per change that landed on main. Major = a big product step; minor = each change after it.
Tag them on GitHub with `scripts/tag-versions.sh` (adds tags and a Release per major; rewrites nothing).

### v1: Launch

| Version | Date | Commit | What |
|---|---|---|---|
| v1.0 | 2026-11-12 | `7d8d1df` | First version of the league site |
| v1.1 | 2026-11-14 | `3feb90f` | Roster: Inder replaces Gurinder as a member |
| v1.2 | 2026-11-14 | `11e93a9` | Captain added. |
| v1.3 | 2026-11-18 | `1eb0f85` | Give every mascot hair; add Harry and Ganga as drop-ins |
| v1.4 | 2026-11-18 | `8d915cb` | Add Awais as a drop-in (CM) |
| v1.5 | 2026-11-18 | `1629b8d` | Team shape on the match page; most-captained 3D stage on home |
| v1.6 | 2026-11-18 | `0af84bd` | Move the most-captained stage to the top of the home page |
| v1.7 | 2026-11-19 | `170ac11` | Club loader (1 to 100, three.js) and captaincy breaking news on home |
| v1.8 | 2026-11-19 | `5babaa1` | Loader: faster and smoother; principles dock beside the ball |
| v1.9 | 2026-11-19 | `bd05185` | Loader: fix root causes of the slowness and the vanishing principles |

### v2: Pick 7 overhaul: bench, vice, chips, new scoring

| Version | Date | Commit | What |
|---|---|---|---|
| v2.0 | 2026-11-20 | `0959fc6` | Pick 7: bench sub, vice-captain, chips, out flags; defensive bonus |
| v2.1 | 2026-11-20 | `723c25d` | Scoring: FPL-style goals by position from 26 Nov; announcement strip |
| v2.2 | 2026-11-20 | `7d78349` | Nav: deadline clock, sliding halfway line, scroll behaviour, phone menu |
| v2.3 | 2026-11-20 | `e0646bc` | Pages: rules deck, line-drawn match grid, season line on stats |
| v2.4 | 2026-11-20 | `96c56e3` | Table: grain orb, podium, interactive standings board |
| v2.5 | 2026-11-20 | `c3cfd3d` | Debloat and speed up: one league read per request, shared helpers, dead code out |
| v2.6 | 2026-11-20 | `720a916` | Squad ratings: FIFA-style cards and a 29-skill matrix for every player |
| v2.7 | 2026-11-20 | `b40924b` | Squad ratings: build cards from what the club knows about players |
| v2.8 | 2026-11-20 | `d3db259` | Squad ratings: scouting order, and form that moves cards after every round |
| v2.9 | 2026-11-20 | `40b71ae` | Rating form: judge by position, and never drop a player whose side won or drew |
| v2.10 | 2026-11-20 | `a31e2b8` | Squad: player webs instead of ratings, so the page isnt a ranking |
| v2.11 | 2026-11-20 | `73ab921` | Ratings: weak foot from the club - Savi and Tadas 5/5, Jaskaran and Awais 1/5 |
| v2.12 | 2026-11-20 | `b9e8f59` | Pick 7: FPL-style gameweek changes and team history |
| v2.13 | 2026-11-20 | `3636a1b` | Pick 7 GW column: name vice-captain and bench changes instead of "Tweaked" |
| v2.14 | 2026-11-21 | `dcbd9ff` | Debloat and fix: reminder emails, legacy draw out, one-pass GW status, single reads |
| v2.15 | 2026-11-21 | `3b3342a` | Squad: anime-style animated portraits for Tadas, Navneet, Ghous and Archit |
| v2.16 | 2026-11-21 | `745a9ed` | Squad: anime portraits for 14 more players from the group photo |
| v2.17 | 2026-11-21 | `7cf297a` | Squad portraits: 2.5D depth layers with GSAP, sharper rendering |
| v2.18 | 2026-11-27 | `9acd889` | Scorecard: optional goal and assist type tags (no points effect) (#1) |
| v2.19 | 2026-11-30 | `1d4367c` | Squad: weekly card movement and a Squad pulse with infographics |
| v2.20 | 2026-11-30 | `67cd960` | Squad pulse: chief creator award, duo only from 2 assists, fix plurals |
| v2.21 | 2026-11-30 | `e3c2c78` | Loader: club crest with a heartbeat and a left-to-right light |
| v2.22 | 2026-11-30 | `1a4f883` | Home news and picker: one live "selected by" for the open gameweek |
| v2.23 | 2026-11-30 | `f8dede8` | Away & travelling: admin-set absences so managers know who to drop or pick |
| v2.24 | 2026-12-02 | `16873f3` | Captain stage: sword-in-the-stone storm that ignites |
| v2.25 | 2026-12-02 | `2cb3f07` | Squad cards: Viking war-poster skin |
| v2.26 | 2026-12-02 | `b28de24` | Revert "Squad cards: Viking war-poster skin" |
| v2.27 | 2026-12-02 | `b44131e` | Enable Vercel Web Analytics (#2) |
| v2.28 | 2026-12-02 | `f2a16a2` | Squad: Shakeel and Sahir as drop-ins; "Nav" matches Navneet in pastes |
| v2.29 | 2026-12-02 | `2954fdc` | Home: RSFC shirts instead of mascots; drop the 3D captain scene |

### v3: Live match day: shots, clock, live goals

| Version | Date | Commit | What |
|---|---|---|---|
| v3.0 | 2026-12-02 | `18a0711` | Scorecard: live shots, attempts on goal and saves (no points effect) |
| v3.1 | 2026-12-02 | `a7b886b` | Match clock: starts by itself at kick-off; shots carry the minute |
| v3.2 | 2026-12-02 | `18e3f59` | Live goals: a Goal button that stamps the minute and pre-fills the scorecard |
| v3.3 | 2026-12-02 | `26cdaf4` | Pick 7: formation ranges instead of exactly 2-2-1-2 |
| v3.4 | 2026-12-02 | `b40ea1a` | Pick 7: FPL-style formation names |

### v4: Design overhaul and dashboard

| Version | Date | Commit | What |
|---|---|---|---|
| v4.0 | 2026-12-03 | `743edd7` | chore: add Impeccable design skill (pbakaus/impeccable) |
| v4.1 | 2026-12-03 | `74843ba` | style(design): smooth easing and tinted cards instead of side stripes |
| v4.2 | 2026-12-03 | `e78d5f8` | Add humanize-ui skill (umitkaanusta/humanize-ui) |
| v4.3 | 2026-12-03 | `901e17c` | Add drill-me skills (timini/drill-me) |
| v4.4 | 2026-12-04 | `ffe6cf7` | Squad page: cards first, rating on the face, compact phone grid |
| v4.5 | 2026-12-04 | `8af97fa` | Update Impeccable skill to v4.13.2 |
| v4.6 | 2026-12-04 | `024aab8` | Trust and phone fixes from the site critique |
| v4.7 | 2026-12-04 | `8d640c9` | Home: This Thursday first, a night pitch, calmer news |
| v4.8 | 2026-12-04 | `2e54b3a` | Clarity and consistency pass: plain labels, table keys, legible type |
| v4.9 | 2026-12-04 | `86e2c8e` | My Team: try Pick 7 without an account; tap the table orb |
| v4.10 | 2026-12-04 | `094011e` | League dashboard: who's winning, and who's moving |
| v4.11 | 2026-12-04 | `79248f7` | Bring the club loader back: once per visit, on any page |
| v4.12 | 2026-12-04 | `5bb3485` | Version history and tagging script |
| v4.13 | 2026-12-10 | `3428c30` | Squad: Satnam and Ajmer as drop-ins (CAM) |
| v4.14 | 2026-12-10 | `c2a3ad9` | Squad: Ajmer renamed to JJ (same id, picks carry over) |
| v4.15 | 2026-12-10 | `6f46230` | Match Centre on every match page |
| v4.16 | 2026-12-12 | (this change) | Printed programme squad cards, Team of the Week, JJ rated 65 |
