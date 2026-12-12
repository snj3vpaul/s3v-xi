---
name: RSFC League
description: The club's kit as the interface. Charcoal shirt fabric, ice heat-press vinyl, one amber armband; sealed until kick-off.
colors:
  k-shell: "#0c0e10"
  k-ground: "#13161a"
  k-raise: "#1a1e23"
  k-raise-2: "#222830"
  k-sunk: "#0f1215"
  k-seam: "#29303a"
  k-seam-2: "#3a4350"
  k-ice: "#e8eef3"
  k-ice-2: "#b7c3ce"
  k-steel: "#8b9bab"
  k-steel-deep: "#5d6c7b"
  k-blue: "#8ec2e6"
  k-blue-deep: "#4f7fa3"
  k-amber: "#f0ad3c"
  k-amber-ink: "#1b1305"
  k-red: "#e8705f"
  k-red-deep: "#b94a3c"
  k-white: "#f4f6f8"
  shirt-red: "#c8503f"
  shirt-red-shade: "#9b3a2e"
  shirt-white-shade: "#d6dde4"
typography:
  display:
    fontFamily: "Big Shoulders Variable, Big Shoulders, Kit Display Fallback, Arial Narrow, sans-serif"
    fontSize: "clamp(3rem, 7.5vw, 6rem)"
    fontWeight: 760
    lineHeight: 0.9
    letterSpacing: "-0.005em"
    fontVariation: "\"wght\" 760"
  headline:
    fontFamily: "Big Shoulders Variable, Big Shoulders, Kit Display Fallback, Arial Narrow, sans-serif"
    fontSize: "clamp(2.07rem, 1.78rem + 1.45vw, 2.6rem)"
    fontWeight: 760
    lineHeight: 0.98
    letterSpacing: "0em"
    fontVariation: "\"wght\" 760"
  title:
    fontFamily: "Big Shoulders Variable, Big Shoulders, Kit Display Fallback, Arial Narrow, sans-serif"
    fontSize: "clamp(1.44rem, 1.33rem + 0.55vw, 1.66rem)"
    fontWeight: 700
    lineHeight: 0.98
    fontVariation: "\"wght\" 700"
  number:
    fontFamily: "Big Shoulders Variable, Big Shoulders, Kit Display Fallback, Arial Narrow, sans-serif"
    fontSize: "2.2rem"
    fontWeight: 860
    lineHeight: 1
    fontFeature: "\"tnum\" 1, \"lnum\" 1"
    fontVariation: "\"wght\" 860"
  body:
    fontFamily: "Atkinson Hyperlegible Next Variable, Atkinson Hyperlegible Next, Kit Text Fallback, system-ui, sans-serif"
    fontSize: "clamp(1rem, 0.97rem + 0.15vw, 1.0625rem)"
    fontWeight: 400
    lineHeight: 1.58
  body-strong:
    fontFamily: "Atkinson Hyperlegible Next Variable, Atkinson Hyperlegible Next, Kit Text Fallback, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 700
    lineHeight: 1.3
  label:
    fontFamily: "Big Shoulders Variable, Big Shoulders, Kit Display Fallback, Arial Narrow, sans-serif"
    fontSize: "0.86rem"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "0.06em"
    fontVariation: "\"wght\" 650"
rounded:
  xs: "1px"
  sm: "2px"
  md: "3px"
spacing:
  xs: "0.4rem"
  sm: "0.75rem"
  md: "1rem"
  panel: "1.35rem"
  lg: "2.75rem"
components:
  button-primary:
    backgroundColor: "{colors.k-ice}"
    textColor: "{colors.k-ground}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.sm}"
    padding: "0.7rem 1.3rem"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.k-white}"
    textColor: "{colors.k-ground}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.k-ice}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.sm}"
    padding: "0.7rem 1.3rem"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.k-raise}"
    textColor: "{colors.k-ice}"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.k-ice-2}"
    rounded: "{rounded.sm}"
    padding: "0.35rem 0.85rem"
    height: "40px"
  chip-on:
    backgroundColor: "{colors.k-ice}"
    textColor: "{colors.k-ground}"
  input:
    backgroundColor: "{colors.k-sunk}"
    textColor: "{colors.k-ice}"
    rounded: "{rounded.sm}"
    padding: "0.6rem 0.8rem"
    height: "46px"
  panel:
    backgroundColor: "{colors.k-raise}"
    textColor: "{colors.k-ice}"
    rounded: "{rounded.md}"
    padding: "{spacing.panel}"
  topbar:
    backgroundColor: "{colors.k-shell}"
    textColor: "{colors.k-ice-2}"
    height: "64px"
  player-tile:
    backgroundColor: "{colors.k-raise-2}"
    rounded: "{rounded.sm}"
    width: "7.6rem"
  player-name-plate:
    backgroundColor: "{colors.k-ice}"
    textColor: "{colors.k-ground}"
    padding: "0.22rem 0.3rem 0.15rem"
  player-info-line:
    backgroundColor: "{colors.k-shell}"
    textColor: "{colors.k-ice-2}"
    padding: "0.2rem 0.3rem"
  captain-badge:
    backgroundColor: "{colors.k-amber}"
    textColor: "{colors.k-amber-ink}"
    rounded: "{rounded.xs}"
    size: "1.2rem"
  vice-badge:
    backgroundColor: "{colors.k-ice}"
    textColor: "{colors.k-ground}"
    rounded: "{rounded.xs}"
    size: "1.2rem"
  seal-tab:
    backgroundColor: "{colors.k-amber}"
    size: "26px"
  squad-card:
    backgroundColor: "{colors.k-raise}"
    textColor: "{colors.k-ice}"
    rounded: "{rounded.sm}"
---

# Design System: RSFC League

## Overview

**Creative North Star: "The Kit Room"**

The interface is made of the club's own kit. The ground is charcoal shirt fabric, panels are pieces stitched on top of it, text is ice heat-press vinyl, structure is steel-blue seams, and there is one amber armband. Amber is spent only on the captain, the deadline and "now", the three things a member needs to act on. White and Red are not decoration. They are the two sides' colours and appear only as data: a bib swatch, a shirt, a team's line on a chart.

Everything is dark. There is no light theme, and the `.theme-night` sections go one shade deeper (shell ground, ground surfaces) instead of inverting. Density is club-scale: square-cut panels with 2–3px corners, hairline seams in place of shadows, Big Shoulders for every title and every number that matters, and Atkinson Hyperlegible Next for everything you read. Players are drawn as kit, never as faces: on the pitch an FPL-style tile (the shirt in the bib they wear, an ice name plate, a dark info line), and on the squad page the back of the shirt (name across the shoulders, rating as the shirt number).

The signature is the peel. Anything sealed until kick-off (rivals' sevens, unposted sheets, an unplayed week) sits under a frosted backing film with an amber corner tab. You can see that something is there, not what. Once the week locks, the film peels back into the corner once, the first time the block is on screen. It is the one authored motion in the world. Pages do not fade or rise in on scroll.

**Key Characteristics:**
- Charcoal fabric ground, ice vinyl text, steel seams, one amber armband.
- White and Red only as team data.
- Square cuts everywhere: 2px corners on controls, 3px on panels, 1px on badges.
- Depth from tone and seams, not shadow.
- Big Shoulders for titles and numbers, Atkinson Hyperlegible Next for reading.
- Players as shirts: FPL tiles on the pitch, shirt backs on the squad page.
- The peel is the signature moment and the only authored motion.

## Colors

A cool near-black fabric ramp with ice text, steel-blue structure, and a single amber accent held to a few percent of any screen.

### Primary
- **Armband Amber** (k-amber): the captain's armband and C badge, the deadline countdown, the urgent state of the nav clock, the peel's corner tab and leftover "Unsealed" tag, the focus ring, the caret and text selection. Nothing else.
- **Armband Ink** (k-amber-ink): text and marks set on amber.

### Secondary
- **Ice Blue** (k-blue): links, positive movement (rating up, form up), the deadline ring's fill, the active-state accent, chart series one. 9.4:1 on the ground.
- **Deep Steel Blue** (k-blue-deep): the crest on the White shirt; hover depth for blue structure.

### Tertiary (team data)
- **The White Side** (k-white): White's bib swatch and shirt body; also the primary button's hover.
- **The Red Side** (k-red): Red's bib swatch, negative points and downward movement, danger buttons and error alerts. 6.1:1 on the ground.
- **Deep Red** (k-red-deep): reserved for Red structure at depth.
- **Shirt Red** (shirt-red) and its **Shade** (shirt-red-shade): the Red kit as drawn on the jersey SVG, slightly deeper than the data red so the shirt reads as fabric; **White Shirt Shade** (shirt-white-shade) is the White kit's side panels.

### Neutral
- **Shell** (k-shell): the topbar, the darkest fabric; the dark info line under a player's name plate; position and form stamps on squad cards.
- **Charcoal Ground** (k-ground): the page; text on ice surfaces.
- **Raised Panel** (k-raise) and **Raised Twice** (k-raise-2): panels, cards, player tiles, tooltips, the deadline bar.
- **Sunk** (k-sunk): inputs, empty pitch slots, the stats field.
- **Seam** (k-seam) and **Strong Seam** (k-seam-2): hairline borders and dividers; input and chip outlines; pitch markings.
- **Ice Vinyl** (k-ice): main text, the primary button, name plates, the selected chip.
- **Ice, Cooler** (k-ice-2): secondary text (9.6:1) and the second half of a two-part title.
- **Steel** (k-steel): muted text (6.3:1), placeholders.
- **Deep Steel** (k-steel-deep): decoration only, never text.

### Named Rules
**The Armband Rule.** Amber means captain, deadline or now. If an element is none of those, it is not amber. Keep it to roughly 5% of any screen.

**The Team Data Rule.** White and Red are the two sides. Use them for which side a thing belongs to and for negative values, never as brand accents or section colour.

**The Contrast Floor Rule.** Text is ice, ice-2 or steel. Deep steel and the seams never carry words.

## Typography

**Display Font:** Big Shoulders (variable; with a size-adjusted Arial Narrow / Roboto Condensed fallback)
**Body Font:** Atkinson Hyperlegible Next (variable; with a size-adjusted Arial fallback)
**Label Font:** Big Shoulders. Short labels are sleeve print in the display face; the `--mono` token is aliased to the display face, and there is no monospace in the system.

**Character:** a condensed athletic block, set heavy and upright like heat-press vinyl, against a text face built for legibility. Big Shoulders is the shirt; Atkinson is the programme notes.

### Hierarchy
- **Display** (760, fluid 3rem to 6rem, line-height 0.9, uppercase): page titles. The home hero runs slightly larger (up to 6.5rem).
- **Headline** (760, fluid 2.07rem to 2.6rem, 0.98): section titles.
- **Title** (700, fluid 1.44rem to 1.66rem, 0.98): panel and group titles.
- **Number** (860, tabular lining figures): shirt numbers, ratings, points hauls, the deadline countdown. Any number a member compares is set in this.
- **Body** (400, fluid 1rem to 1.06rem, 1.58): all reading text, paragraphs capped at 68ch, ledes at 58ch in ice-2.
- **Label** (650, 0.86rem, 0.06em, uppercase): sleeve print for table heads, board heads, position stamps, badges.

### Named Rules
**The Vinyl Numbers Rule.** Every number that matters is Big Shoulders at 760–860 with tabular figures. Never set a score or a rating in the text face.

**The No Italic Rule.** The second half of a title is the same vinyl, upright, one shade cooler (ice-2). No italic accent words.

## Layout

A single centred column, `min(1120px, 100% − 2rem)`, with main content padded 2.5rem top and 5rem bottom. Rhythm runs on a small set of steps: 0.4rem inside chip rows, 0.75rem inside rows, 1rem grid gaps and stack spacing, 1.35rem panel padding, 2.75rem between major blocks. Grids are auto-fit with sensible minimums (240px, 320px; squad cards 236px). On phones the squad grid goes to two small shirts a row and a card widens to the full row when its numbers are opened.

The sticky topbar is 64px (54px once scrolled) and hides on scroll down. The first viewport on home is the kick-off panel: the title, the next fixture with bib swatches, the deadline as a large amber countdown, the primary "Pick your 7" button directly under it, then the sealed sevens. The common breakpoints are 560px, 600px, 760px and 960px.

## Elevation & Depth

Flat. `--shadow` is `none`. Depth comes from tonal steps of the fabric (sunk, ground, raise, raise-2, with shell for the bar) and from 1px seams. A panel is a lighter piece of fabric stitched on with a hairline, not a card floating over the page. Selection and captaincy are shown with an inset 2px ring (amber for the captain), not lift.

### Shadow Vocabulary
- **Popover drop** (`box-shadow: 0 12px 24px -12px rgba(0, 0, 0, 0.7)`): floating tooltips only (the deadline clock's tip, chart tips). Never on a resting panel or card.

### Named Rules
**The Stitched-On Rule.** Resting surfaces have no shadow. If it needs to stand out, raise its tone one step or strengthen its seam.

## Shapes

Square-cut. Controls and tiles are 2px, panels and boards 3px, badges and stamps 1px. The kit's own geometry recurs: the jersey silhouette, the amber corner tab cut as a right triangle by clip-path, the folded corner of the peel film, hairline pitch markings. Circles appear only where the subject is round: the pitch's centre circle, the deadline ring, small live dots.

### Named Rules
**The Square Cut Rule.** No pills and no radius above 3px on anything that holds text.

## Components

### Buttons
Ice vinyl and seam outlines; confident, square.
- **Shape:** square-cut (2px), minimum 44px tall; small 36px, large 54px.
- **Primary:** ice on charcoal text, Atkinson 700 at 0.95rem; hover goes to the White side's near-white; press nudges down 1px.
- **Secondary:** transparent with a strong-seam outline and ice text; hover raises the background to the panel tone and the outline to ice-2.
- **Danger:** red text and a half-strength red outline; hover tints the fill with 12% red.
- **Focus:** a 2px amber outline, 3px offset, everywhere.
- **Text link:** ice, 2px seam underline offset 6px that turns ice on hover, with a nudged arrow icon.

### Chips
- **Style:** square tabs (2px), 40px tall, strong-seam outline, ice-2 text.
- **State:** selected (pressed or current) flips to ice fill with charcoal text. Bench chips are dashed on the sunk tone.

### Cards / Containers
- **Corner Style:** 3px.
- **Background:** raised panel on the ground.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** 1px seam.
- **Internal Padding:** 1.35rem.

### Inputs / Fields
- **Style:** sunk fill, strong-seam border, 2px corners, 46px tall; labels in Atkinson 700 above.
- **Focus:** border goes to ice-2 plus the amber focus outline; caret is amber.
- **Error:** alerts are a 12% red tint on the ground with a half-strength red border; warnings the same in amber, confirmations in ice blue.

### Navigation
The topbar is the darkest fabric (shell) with a seam underneath. The RSFC wordmark is Big Shoulders 860 in ice with a lighter steel half. Links are Atkinson 600 in ice-2; a 2px ice line follows hover and rests under the current page. One live element: the deadline clock, a square-cut readout in the display face with a ring that fills in ice blue, an amber edge when you have no team yet, and a solid amber fill when the deadline is urgent.

### The Peel (signature)
A sealed block is a 2px-cornered panel with a strong seam. Over it sits the film: a pale ice tint (13%) with a 7px backdrop blur and desaturation, an inner 1px ice hairline, and its bottom-right corner cut away to reveal a 26px amber triangle (the lifted tab). A dark label on the film says what is there and when it opens ("12 sevens in", "Sealed until kick-off"). The content under the film is inert and hidden from assistive tech while sealed, and real secrets are never placed under it. Once open, the film animates its clip-path to nothing over 0.95s (`cubic-bezier(0.65, 0, 0.35, 1)`) as the tab grows and fades, triggered once when 12% of the block is in view, and a small amber "Unsealed at kick-off" tag stays in the corner. With reduced motion, or with `?still` in the URL (for screenshots and links shared later), it shows the settled state immediately. At table-cell size the same idea is a sealed chip: a 10% ice tint with an 11px amber corner.

### Player Tile (FPL-style)
How a player appears everywhere except the squad page. A raised-twice tile (2px, seam border, about 7.2–7.6rem wide) holding the player's shirt in the bib they wear (White or Red), an ice name plate in Big Shoulders 760 uppercase with charcoal text, and a dark shell info line underneath for points or position in ice-2, with the points haul in Big Shoulders 860. Captain and vice are square armband badges: C in amber with armband ink, V in ice with charcoal; in the picker they are toggle squares at the tile's top left, dashed until chosen. The captain's tile also carries an inset 2px amber ring. Empty slots are sunk, dashed, with a dashed ghost shirt. Rows sit on hairline pitch markings, attack at the top.

### Shirt-Back Squad Card
The squad page draws each player as the back of their shirt. A raised panel (2px, seam) whose top stage is filled with the position's steel tone (defence the deepest, attack the lightest) under faint pitch lines; the shirt back sits cropped at the bottom with the name heat-pressed across the shoulders (squeezed to fit long names) and the card rating as a large shirt number with a trim-coloured edge. A shell stamp top left gives the position; a shell stamp top right gives this week's change (ice blue up, red down, inverted to a solid fill for a big move). Below: the rating in Big Shoulders 860, a sparkline, a six-stat face grid set like a team-sheet table, and a "numbers" disclosure.

### Jersey
The one drawing of the kit: a flat SVG shirt with no gradients and no ids, White (near-white body, red trim, steel-blue crest) or Red (red body, white trim and crest). Small sizes swap the crest for an initial. The captain's shirt wears an amber armband on the left sleeve.

### Icons
One drawn set on a 16-unit grid: 1.75 stroke, square caps, mitred joins, currentColor, sized 1em on the text baseline. Arrows, filled carets for change (up and down with the size of the move) and a filled star for ratings. Decorative unless labelled.

## Do's and Don'ts

### Do:
- **Do** keep amber for the captain, the deadline and "now", at roughly 5% of a screen.
- **Do** use White and Red only to say which side something belongs to, and red for negative values.
- **Do** set every important number in Big Shoulders 760–860 with tabular figures.
- **Do** cut corners square: 2px controls, 3px panels, 1px badges.
- **Do** show depth with tone steps and 1px seams.
- **Do** draw players as shirts in their bib: FPL tiles on the pitch, shirt backs on the squad page.
- **Do** put anything hidden until kick-off under the peel, and settle it instantly for reduced motion and `?still`.
- **Do** use the 2px amber focus outline on every interactive element.

### Don't:
- **Don't** use colour gradients or glow. Gradient functions may only draw hard-edged shapes (the select caret, the stats dot texture).
- **Don't** use frosted glass anywhere but the peel film; it is the sealed state, not a surface style.
- **Don't** use pills or radii above 3px on text-bearing elements.
- **Don't** put soft shadows on resting cards; the popover drop is for floating tips only.
- **Don't** add kickers or eyebrow labels above titles; the title carries the page.
- **Don't** add scroll-reveal, hover lift or entrance choreography; the peel is the authored moment.
- **Don't** add a custom cursor or hover-follow effects.
- **Don't** draw players as faces, portraits or cartoon mascots.
- **Don't** use emoji as UI or a monospace label face.
