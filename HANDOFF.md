# Handoff: next session

Start a new session on `snj3vpaul/s3v-xi` with the **GitHub plugin connected** (claude.ai/customize/connectors), then paste:

> Read HANDOFF.md and do task 1.

## Task 1: version tags and releases (blocked last session)

Put a `vMAJOR.MINOR` tag on every change on `main`, plus one GitHub Release per major. Nothing gets rewritten.

- The mapping is in `VERSIONS.md`: 57 changes, v1.0 → v4.11 (v4.12 = the version-history change itself; tag it on its merge commit `5bb3485` when you run this).
- Majors: v1 Launch (Nov 12) · v2 Pick 7 overhaul (Nov 20) · v3 Live match day (Dec 2) · v4 Design overhaul and dashboard (Dec 3).
- Easiest: `./scripts/tag-versions.sh` (creates annotated tags, pushes them, then `gh release create v1.0 … v4.0` with the rows as notes; safe to re-run).
- If git push of tags is refused, use the GitHub plugin/API instead: for each row create the tag object (`POST /repos/snj3vpaul/s3v-xi/git/tags`, type commit, full SHA) then the ref (`POST …/git/refs`, `refs/tags/vX.Y`), then a Release for v1.0, v2.0, v3.0, v4.0.
- Done when: `git ls-remote --tags origin` lists 58 tags (v1.0 … v4.12) and the Releases page shows 4 releases.

**Why it was blocked:** the cloud session's git proxy accepts branch pushes but refuses tag pushes (HTTP 403), and its GitHub API access is read-only for tag/ref paths.

## Task 2 (optional): remaining design findings, "batch 5"

From the full-site critique (impeccable skill). Everything else is merged.

1. Match page: scoresheet grid, 0–0 bars, timeline icons (F24, F25, F29).
2. Stats charts: goals-axis range, search in the season race (F45–F47).
3. Squad cards: star cost on the card, phone copy, radar scale (F8, F56, F58); a default portrait instead of the mascot (F55/F71).
4. Site-wide: varied page heroes, consistent headers (F9, F10); friendlier scorecard-history dates (F26); bib colour tokens (F65).

## Where things stand

- `main` is at `5bb3485`, live on Vercel (auto-deploys from `main`).
- Latest work: league dashboard at `/dashboard` (`lib/league/dashboard.ts` + tests), club loader back once per visit, guest try-mode on My Team, rules/stats/squad/matches page pass.
- Checks before any commit: `npm run lint` (tsc) and `npm test` (175 pass). Delete the `AGENTS.md` that `next dev` generates before committing.
- Workflow the owner uses: branch per change → `git merge --no-ff` into `main` → push. Ask before merging to `main` unless told "merge".
- Project skills: `.claude/skills/` has impeccable, dashboard-design, humanize-ui, drill-me.
- The owner prefers short answers that lead with the next action.
