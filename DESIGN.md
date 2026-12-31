---
name: Tablewright landing
description: A near-black page with one blue light behind the live data table; everything else is shadcn neutrals.
colors:
  brand-blue-dark-theme: "oklch(0.74 0.14 250)"
  brand-blue-light-theme: "oklch(0.5 0.17 255)"
  brand-foreground-dark-theme: "oklch(0.16 0.03 255)"
  brand-foreground-light-theme: "oklch(1 0 0)"
  glow-dark-theme: "oklch(0.6 0.17 255 / 0.2)"
  glow-light-theme: "oklch(0.62 0.17 255 / 0.14)"
  ground-dark: "oklch(0.145 0 0)"
  ground-light: "oklch(1 0 0)"
  window: "var(--card)"
  rule: "var(--border)"
  paper-on-dark-page: "oklch(1 0 0)"
  paper-on-light-page: "oklch(0.145 0 0)"
typography:
  display:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "4.5rem"
    fontWeight: 700
    lineHeight: 1.04
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  eyebrow:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
  lede:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
  statement:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 600
    lineHeight: 1.25
  title:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
  data:
    fontFamily: "Fira Code Variable, ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  band: "24px"
  grid: "16px"
  window: "12px"
  control: "8px"
  pill: "9999px"
spacing:
  section: "96px"
  gutter: "24px"
  gap: "16px"
components:
  section-head:
    typography: "{typography.headline}"
  paper:
    backgroundColor: "{colors.paper-on-dark-page}"
    rounded: "0"
  cta-primary:
    backgroundColor: "{colors.brand-blue-dark-theme}"
    textColor: "{colors.brand-foreground-dark-theme}"
    rounded: "{rounded.control}"
    height: "44px"
  cta-secondary:
    backgroundColor: "{colors.window}"
    rounded: "{rounded.control}"
    height: "44px"
  window:
    backgroundColor: "{colors.window}"
    rounded: "{rounded.window}"
  pill:
    rounded: "{rounded.pill}"
---

# Design System: Tablewright landing

> Written from the built page, the day the landing moved from the orange marking plate to a dark-first SaaS look. It replaces the old world; nothing of the orange remains. `PRODUCT.md` holds product truth; this file holds the look. Landing only: the library components stay on the user's shadcn tokens, and the docs take only the brand accent.

## Overview

**Creative North Star: "The Lit Window"**

A dark room with one screen on. The page is near-black and quiet; one soft blue light sits behind the one real object, the live Data Table, framed like a product window. The headline is centered and large, the actions are two, and everything below is a few ruled grids of plain statements. The table is still the picture: it is operable in the first screen on a laptop, and one scroll down on a phone.

The page proves one claim in the open: your sort is the URL. A preset or a header click changes the table; a beam runs from the sorted header to its `sort=` token in the address bar, and the address bar rings once.

**Direction pin.** The look was fixed by the owner, not rolled: "modern SaaS in the style of Linear and Vercel: dark-first, near-black page, centered large headline with a small pill announcement badge, a short subheadline, a primary and a secondary CTA, a soft glow behind a framed product window, a feature grid with subtle borders and lucide icons, the bento proof, a closing CTA band, a clean multi-column footer." Product truth and function from `PRODUCT.md` carry over unchanged.

**Section template (the Peel direction).** The owner liked the structure and craft of peel.tuguidragos.com, not its orange or its content. Every content section after the hero is built from one small set of parts (`components/landing/section.tsx`): a small accent **eyebrow**, a big tight **headline**, a **lede** whose `<strong>` words carry the hierarchy in full foreground, the **real product**, then a **points grid** (accent icon, short title, one sentence, optionally one link). Features, the Data Grid, the proof bento and the install section all use it. Two sections break the pattern on purpose: a **statement** right after the hero, and one light **paper** section for the strongest trust topic.

**Key Characteristics:**
- Dark first, light also designed: both themes are shadcn neutrals plus one blue, and both pass contrast.
- One blue, used as text on the key phrase, the primary button, small live-state marks and one quiet wash of light behind the window. Never as a surface for a whole region.
- Product as hero: the framed live table sits right under the actions on every width.
- Ruled, not carded: the feature grid is one bordered block divided by 1px lines, not six floating cards.
- Motion introduces the page and answers the visitor: the hero headline resolves word by word, the sections rise in once as they scroll into view, controls press and grow a few percent under the pointer, and the page scrolls smoothly. One beam and one ring explain the URL. All of it is off, or final at once, under reduced motion.
- Flat surfaces: no gradient text, one glow, no gradient fills. Solid colours, borders and the one accent carry the page.

## Colors

Strategy: **Restrained.** Neutral ground, one accent under 10% of the surface, plus the glow.

### Primary
- **Signal Blue** (`--brand`): dark theme `oklch(0.74 0.14 250)` (8:1 on the page, 7:1 on the card); light theme `oklch(0.5 0.17 255)` (6:1 on white). Used for the second half of the headline and of the closing h2, the pill's label, feature icons, URL token chips, the sorted-header outline, the beam and the pressed-preset ring.
- **Solid Blue** (`--brand-solid` with `--brand-solid-foreground`): the same blue as a fill for the primary button. Dark theme: dark ink on blue, 8:1. Light theme: white on blue, 6:1. Hover is the fill at 90%.
- **Glow** (`--glow`): the same hue at 14% (light) to 20% (dark) alpha, one radial gradient, one use: a faint wash behind the product window. It is the only gradient background on the page. (The border beam's arc, a state cue that runs once, is the only other gradient.)

### Neutral
- **Ground**: shadcn `--background` (near-black `oklch(0.145 0 0)` in dark, white in light). **Window and tiles**: `--card`. **Rules**: `--border`. **Quiet text**: `--muted-foreground`. No second palette in either theme.
- The window border is the border colour with 28% of the brand mixed in (`color-mix`), so the window picks up the light behind it.

### Paper
One surface inverts the theme: **the paper** (`.tw-paper`, in `global.css`). On the dark page it is the light theme's tokens (white ground, near-black ink, the light-theme blue); on the light page it is the dark theme's tokens. It re-points `--background`, `--foreground`, `--card`, `--muted`, `--muted-foreground`, `--border` and the brand tokens for everything inside, so components use their normal token classes and no raw colour appears in a component. It is the only place the page changes theme; it is used once.

### Named Rules
**The One Light Rule.** There is one accent and one source of light. If a second hue wants in, it is a status colour (the green tick on a passing check), never decoration.
**The Pair Rule.** A blue fill always carries its own foreground token. Never fixed white or black on blue.
**The No-Neon Rule.** Cyan and violet read as the generic AI palette on near-black. The blue sits between them on purpose, at moderate chroma.

## Typography

**Display and body font:** Fira Sans (400, 500, 600, 700), system sans as fallback. Kept from the previous look so the docs and the landing share one voice.
**Data font:** Fira Code Variable, for the address bar, URL tokens, commands, file names and code only.

**Character:** a sturdy humanist sans in tight bold for the headlines; a coding mono for what really is data.

### Hierarchy
- **Display** (700, 2.5rem on a phone, 3.75rem from `sm`, 4.5rem from `lg`, 1.04, -0.02em): the h1, centered, two lines: the plain sentence, then the key phrase in Signal Blue.
- **Headline** (700, 2.25rem on a phone, 3rem from `sm`, 3.75rem from `lg`, -0.02em, balanced, centered): section h2s.
- **Eyebrow** (600, 1rem to 1.125rem, Signal Blue): one short plain label above each section h2 ("The Data Table", "Proof"). It names the section; it is never a number and never a claim.
- **Lede** (600, 1.125rem to 1.25rem, muted, `text-pretty`, at most 42rem): under the headline. `<strong>` words inside it are full foreground and carry the sentence.
- **Statement** (600, 1.5rem on a phone, 2.25rem from `sm`, 3rem from `lg`, muted with the key phrase in full foreground): the one large sentence after the hero.
- **Title** (600, 1.125rem): feature headings with their icon.
- **Body** (400, 1rem to 1.125rem, 1.6, `text-pretty`): at most 65ch; the subheadline is `muted-foreground`. Never under 14px anywhere.
- **Label** (500, 0.875rem): pill, switches, presets, links.
- **Data** (400, 0.875rem): everything mono.

### Named Rules
**The 14 Rule.** No text on the landing is under 14px, badges and inline code included.
**The No Gradient Text Rule.** Emphasis in the headline is a flat colour on a `span`, never a gradient fill.

## Layout

A 72rem (`max-w-6xl`) column, 16px gutters on a phone, 24px from `sm`. Order: header, hero, statement, feature grid, Data Grid, paper (ownership), proof bento, install, footer.

- **Hero.** Everything centered: pill, h1, sentence, two actions, the install command with its `aliases.lib` note and links, then the framed window. The window has the same width as the column; its glow extends 4% past each side.
- **Statement.** One centered sentence, `max-w-4xl`, in muted text with the key phrase in full foreground. No heading and no buttons (`<section aria-label>`). It names the two problems from `PRODUCT.md` (a generated table can be div markup with no keyboard support; a packaged table's code is not yours to change) and what Tablewright is instead. No numbers and no frequency claims ("often", "always").
- **Section head and points.** Every section below the statement opens with the same head: eyebrow, h2, lede (and an action where the section has one), then its product, then a points grid. Two sections vary it: the paper has no eyebrow (its tape label is its one label), and the proof bento keeps the eyebrow but ends in proof tiles, not a points grid. The points grid is the ruled block described next, reused by Features (3 columns), the Data Grid (4, each with a docs link), the paper (4, each with a docs link) and the install section (3 steps, each with a docs link).
- **Paper (ownership).** A full-width band in the inverted theme, headline "Edit any file. The CLI will not undo it.", a tilted tape label ("You own every line") straddling its top edge (the one tactile touch; ends cut by `clip-path`), a lede, four points with links into the CLI and Updating pages and one test, and a line saying plainly that the CLI runs with `npx tablewright` and that `shadcn add` files carry no stamp. Facts only, from `cli.mdx`, `updating.mdx` and the registry test.
- **Feature grid.** Six cells, 1 column on a phone, 2 from `sm`, 3 from `lg`, in one bordered block with 1px dividers (`gap-px` on the border colour). Each cell: icon and title on one line, one sentence below.
- **Data Grid.** The section head with a secondary action, then the docs' live grid in its own lit-border window, with no glow, centered and capped at 57.25rem (its columns plus room for an always-visible scrollbar). The window has one fixed height per breakpoint; the grid scrolls in what the controls leave. The grid's code loads when the section nears the viewport (at once without `IntersectionObserver`); without JavaScript the box links to the docs. Four ruled points follow it.
- **Proof bento.** A 6-column grid with unequal spans: URL (4), installed files (2, two rows tall), markup check (2), scope (2). "The ten rules" is a disclosure below.
- **Install.** No outer box (the points grid is the only ruled block), centered: the section head (eyebrow, the h2, lede), the command, the same two actions, three ruled steps (base, `aliases.lib`, nuqs adapter) linking to the install guide, the clone command for contributors.
- **Footer.** Four columns from `md` (brand and a plain sentence, Docs, Install, Project), one column on a phone, then a rule and one line of licence and scope. Only links to pages that exist.
- **Spacing.** One rhythm: every section ends with 96px of padding on desktop and 64px on a phone, so the next one needs none above it. The head sits 56px (40px on a phone) above its product; more space above a heading than below it. The paper band pads itself 96px (64px) top and bottom.

## Elevation & Depth

Flat. Depth comes from the page being dark, the window border being lit, and the glow behind the window. The one drop shadow is the header pill's (below); everywhere else: a border or a fill, never both on one tile. The glow is the one gradient, not a box shadow, and it sits behind the window, never on it.

## Shapes

Band 24px, grid block 16px, window 12px, controls 8px, pill fully round and used for two elements (the announcement and the header). Code wells are a fill with no border. The library table keeps its own 6px border (it is the user's component).

## Components

### The pill
A link, 34px tall (44px on a phone), border and a translucent card fill: a Signal Blue tinted label "v0.1" and the text "Base UI, Radix and React Aria", with an arrow. It states a true fact (three bases, the released version) and links to "Find your base". It never says "new" and carries no count.

### The header
A floating glass pill, not a full-width bar: centered, at most the 72rem column wide, inset 12px from the top and 16px (24px from `sm`) from the page edges, 56px high with a 28px radius (so an open phone menu is a rounded card, not an ellipse). It is `bg-fd-background` at 88% (fully opaque where `backdrop-filter` is unsupported) with a 16px backdrop blur, full-foreground links, a foreground focus ring, no color transitions inside it (a paper switch changes every color at once), a hairline `--color-fd-border` and Tailwind's `shadow-lg`: the one drop shadow on the page, there so the pill reads over moving content. Fumadocs' `HomeLayout` renders it (logo, Docs link, search, GitHub, theme toggle; on a phone the Docs link, search and menu) and exposes no class hook, so `global.css` restyles `#nd-home-layout > #nd-nav`; the docs header is untouched. The header stays in flow and sticky at 70px (inset, the 56px bar and its border) with `pointer-events: none` outside the pill, so the hero never sits under it and no layout shifts. Phone controls are 44px.

Over the paper the pill switches to the paper's theme (`header-paper.tsx`, a client component that renders nothing): while the paper section is under the pill's middle it sets `data-paper` on the header, and `global.css` applies the paper's tokens to it (and re-points the Fumadocs tokens, which resolve once at `:root`). The glass fade is 0.2s and is off under `prefers-reduced-motion`.

### Actions
Primary: Signal Blue fill, 44px high, 8px radius, label and arrow. Secondary: card fill, 1px border, same size. Both sit in a spring wrapper: 3% larger on hover, 3% smaller on press (transform only; they never slide, so the pointer stays on them). In the hero: "Get started" (carries the chosen base to the guide) and "View on GitHub". In the install section: "Installation guide" and the same GitHub link.

### The window
A card with an address bar (live URL, tokens split on `&`, the `sort=` token tinted, Copy URL), a row with the Preview/Source switch and the Base switch, a row of presets, the table, and a footer of live checks plus what a shared link carries. The sorted header carries a 2px Signal Blue inset outline.

### Presets
Three outline buttons ("Sort by title", "Open tasks", "Newest first") that write the table's own URL keys. Pressed = filled neutral with a Signal Blue ring; press again to clear. "Clear" shows only when there is state. A polite status region announces each change.

### The beam
Three 2px segments (up from the header, across a lane above the header, up to the token) draw once in sequence by transform, then rest at 55% opacity as a connector. A shared link that already has a sort shows the resting connector without drawing.

### Border beam
An arc travels once round the address bar's edge when the URL really changes (rotate and opacity only).

### Install command
A bordered card-coloured line with a `$`, the command (scrolls sideways, never breaks), and a secondary Copy button. It follows the Base switch on the window. Under it: the `aliases.lib` note and "Find your base", "Check your alias".

### Feature grid cells
Icon (lucide, 20px, Signal Blue, decorative) beside a 600-weight title; one muted sentence. Hover lifts the cell to the card fill. No tiles around the icons.

### Bento tiles
Card-filled, bordered tiles. The URL tile has live key rows (values as blue chips); neutral tiles for installed files (the real registry output for the chosen base), markup (live checks and test links) and scope (Today and Planned badges).

## Motion

Library: Motion's `motion/mini` (`animate`, Web Animations with no React layer), in `components/landing/motion.tsx`. Smooth scrolling: Lenis, mounted by the home layout only (`smooth-scroll.tsx`), so the docs keep native scrolling.

**The focal moment.** On load the hero headline resolves word by word (blur 10px to 0, 14px rise, 70ms apart, 0.7s each, ease-out `cubic-bezier(0.16, 1, 0.3, 1)`), then the sentence, the actions, the install command and the window follow at 0.5, 0.62, 0.74 and 0.86s. The window only fades (no rise), because `#live-checks` lives inside it and a cold link must land where it ends up. The closing h2 resolves the same way when it scrolls into view: the page's bookend.

**Scroll reveals.** Once only, when 20% is in view: section headers fade and rise 14px; feature cell content fades and rises (the cell keeps its fill, so the 1px grid lines never flash); bento tiles rise 18px and settle from 98% scale (from `md` up; on a phone the scale would shrink the 44px links below 44px), staggered 40 to 120ms; the install section's command, actions and clone line follow the h2 at 0.25, 0.35 and 0.55s.

**Hover and press.** Actions grow 3% on hover and shrink 3% on press (spring). Bento tiles grow 1%. A feature icon turns and grows on its cell's hover. Nothing slides, so the pointer never leaves its target. Touch devices get no hover motion.

**Smooth scroll.** Lenis eases wheel input. `#...` links scroll through one click handler (not Lenis `anchors`; the skip link and modified clicks stay native) and stop at the target's `scroll-margin-top` (the sticky header). Nested scrollers (the table region, the source box, popovers) and dialogs scroll natively. Keyboard scrolling, find-in-page and touch are native.

**Reduced motion and no-JS.** The server HTML is fully visible. Hidden start states live in CSS under `html.tw-motion`, a class an inline script (`motion-gate.ts`) sets before first paint only when reduced motion is off; it drops the class after 2.5s if hydration has not set `data-tw-ready`. Print and a section holding keyboard focus force the final state. Under reduced motion Lenis is not created, every `[data-reveal]` is pinned to its final state, and hover and press are off (and rest at once if the setting turns on mid-hover).

## Do's and Don'ts

### Do:
- **Do** keep the live table directly under the first actions on every width.
- **Do** keep every claim attached to something the visitor can operate, read or open (a test link, a file, the live DOM).
- **Do** mark planned work "Planned" and today's work "Today".
- **Do** give any blue fill its foreground token, and check both themes.
- **Do** animate only transform, opacity and the headline's blur, and turn every effect off under `prefers-reduced-motion`.

### Don't:
- **Don't** put a number above a heading, or a claim in an eyebrow. The eyebrow is one plain label, the same size and colour in every section. (An owner decision overrides the usual ban on kickers: the section template is the point of the Peel direction.)
- **Don't** use the paper twice, or a second tactile touch (one tape label, nothing else torn, tilted or stamped).
- **Don't** use gradient text, gradient fills, a second glow, drop shadows (the header pill's is the one), or a second accent hue.
- **Don't** invent numbers, logos, testimonials, star counts or "trusted by".
- **Don't** wrap feature icons in tiles or float equal cards; every points grid is one ruled block.
- **Don't** let the landing's blue or fonts leak into the copied library components. The docs take only the accent (links, the active sidebar row, focus ring).
