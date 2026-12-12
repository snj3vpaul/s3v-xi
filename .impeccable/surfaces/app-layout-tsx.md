---
version: 1
slug: "app-layout-tsx"
primary_target: "app/layout.tsx"
related_targets: ["app/page.tsx","app/squad/page.tsx","app/team/page.tsx"]
---

# Surface brief: RSFC League, whole site (redesign, Dec 2026)

**Scope and mode:** every route; Operate (members check the deadline, pick a seven, read the table and results, often on a phone at night).
**Audience and job:** the club's regulars and admins. Pick a seven before Thursday 10 pm kick-off, then follow the scoresheet, the table and the bragging rights.
**Constraints the user pinned (Dec 12, 2026):** Charcoal & Ice palette plus amber; no custom cursor; new display and text faces; keep the 3D home pieces, restyled; players drawn FPL-style as shirts with name plates (no animated portraits or mascots, user change mid-build); the concept is "sealed until kick-off"; ship as a Vercel preview first, merge only on the user's word. Gradients, glow, glass and emoji UI stay banned (PRODUCT.md).
**Memorable moment:** the peel. Sealed things peel open at kick-off.
**Unresolved:** none blocking.

## Direction contract

THESIS: The club's own kit as the interface's material: charcoal shirt fabric, ice heat-press vinyl, an amber armband. It refuses the category default (a purple/green FPL dashboard of rounded stat tiles) and the incumbent cream-and-italic-serif programme.

OWN-WORLD: Charcoal fabric shell and ground (cool near-black, graphite raised surfaces), ice vinyl text and rules, steel blue structure, amber only for captain, deadline and "now". White and Red keep their team colours as data. Big Shoulders (condensed athletic block) for page titles and every important number; Atkinson Hyperlegible Next for all reading text. Square-cut panels with 2px corners, heat-press numerals, stitched hairline seams; no pills, no soft-shadow cards, no mono labels.

STORY: A member sees at once what is open (the deadline, their seven), what is sealed until kick-off, and what was settled on the scoresheet. They pick, captain, save, and come back after the match to watch it unseal.

FIRST VIEWPORT: Home on a phone: a top bar with the RSFC wordmark, the deadline as a large amber shirt-number countdown and the primary "Pick your 7" button directly under it; the next fixture (White v Red, Thursday 10 pm) beside it on desktop; below, the sealed rivals' sevens under the frosted film with an amber pull-tab and the count of sevens in.

FORM: Kit room, position 6 of my ordered list; seed:90bcc4dec84224bb. Signature move: the peel, a frosted backing film with an amber corner tab over anything sealed until kick-off, peeling back (clip-path) once it locks. Squad cards are shirt backs: the player's shirt in their bib, name across the shoulders, rating as the shirt number. Everywhere else a player is an FPL-style tile: shirt, ice name plate, points line, square C/V armband badges.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
