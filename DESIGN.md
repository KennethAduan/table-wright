---
name: Tablewright landing
description: A near-black page with one blue light behind the live data table; everything else is shadcn neutrals.
colors:
  brand-blue-dark-theme: "oklch(0.74 0.14 250)"
  brand-blue-light-theme: "oklch(0.5 0.17 255)"
  brand-foreground-dark-theme: "oklch(0.16 0.03 255)"
  brand-foreground-light-theme: "oklch(1 0 0)"
  glow-dark-theme: "oklch(0.6 0.17 255 / 0.32)"
  glow-light-theme: "oklch(0.62 0.17 255 / 0.26)"
  ground-dark: "oklch(0.145 0 0)"
  ground-light: "oklch(1 0 0)"
  window: "var(--card)"
  rule: "var(--border)"
typography:
  display:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "4.5rem"
    fontWeight: 700
    lineHeight: 1.04
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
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

**Key Characteristics:**
- Dark first, light also designed: both themes are shadcn neutrals plus one blue, and both pass contrast.
- One blue, used as text on the key phrase, the primary button, small live-state marks and two quiet washes of light. Never as a surface for a whole region.
- Product as hero: the framed live table sits right under the actions on every width.
- Ruled, not carded: the feature grid is one bordered block divided by 1px lines, not six floating cards.
- Motion only where it explains state or introduces the page: one entrance, one beam, one ring, one press. All off under reduced motion.

## Colors

Strategy: **Restrained.** Neutral ground, one accent under 10% of the surface, plus the glow.

### Primary
- **Signal Blue** (`--brand`): dark theme `oklch(0.74 0.14 250)` (8:1 on the page, 7:1 on the card); light theme `oklch(0.5 0.17 255)` (6:1 on white). Used for the second half of the headline and of the closing h2, the pill's label, feature icons, URL token chips, the sorted-header outline, the beam and the pressed-preset ring.
- **Solid Blue** (`--brand-solid` with `--brand-solid-foreground`): the same blue as a fill for the primary button. Dark theme: dark ink on blue, 8:1. Light theme: white on blue, 6:1. Hover is the fill at 90%.
- **Glow** (`--glow-a`, `--glow-b`): the same hue at 18 to 32% alpha, as radial gradients only. Two uses: a wash from the top edge of the hero, and a wash behind the product window. A third faint one in a corner of the URL tile.

### Neutral
- **Ground**: shadcn `--background` (near-black `oklch(0.145 0 0)` in dark, white in light). **Window and tiles**: `--card`. **Rules**: `--border`. **Quiet text**: `--muted-foreground`. No second palette in either theme.
- The window border is the border colour with 28% of the brand mixed in (`color-mix`), so the window picks up the light behind it.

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
- **Headline** (700, 1.875rem to 3rem, -0.02em, balanced, centered): section h2s.
- **Title** (600, 1.125rem): feature headings with their icon.
- **Body** (400, 1rem to 1.125rem, 1.6, `text-pretty`): at most 65ch; the subheadline is `muted-foreground`. Never under 14px anywhere.
- **Label** (500, 0.875rem): pill, switches, presets, links.
- **Data** (400, 0.875rem): everything mono.

### Named Rules
**The 14 Rule.** No text on the landing is under 14px, badges and inline code included.
**The No Gradient Text Rule.** Emphasis in the headline is a flat colour on a `span`, never a gradient fill.

## Layout

A 72rem (`max-w-6xl`) column, 16px gutters on a phone, 24px from `sm`. Order: header, hero, feature grid, proof bento, closing band, footer.

- **Hero.** Everything centered: pill, h1, sentence, two actions, the install command with its `aliases.lib` note and links, then the framed window. The window has the same width as the column; its glow extends 4% past each side.
- **Feature grid.** Six cells, 1 column on a phone, 2 from `sm`, 3 from `lg`, in one bordered block with 1px dividers (`gap-px` on the border colour). Each cell: icon and title on one line, one sentence below.
- **Proof bento.** A 6-column grid with unequal spans: URL (4), installed files (2, two rows tall), markup check (2), scope (2). "The ten rules" is a disclosure below.
- **Closing band.** A bordered band, centered: h2, the command, the same two actions, the clone command for contributors.
- **Footer.** Four columns from `md` (brand and a plain sentence, Docs, Install, Project), one column on a phone, then a rule and one line of licence and scope. Only links to pages that exist.
- **Spacing.** 96px between sections on desktop, 64px on a phone; more space above a heading than below it.

## Elevation & Depth

Flat. Depth comes from the page being dark, the window border being lit, and the glow behind the window. No drop shadows anywhere: a border or a fill, never both on one tile. The glow is a gradient, not a box shadow, and it sits behind the window, never on it.

## Shapes

Band 24px, grid block 16px, window 12px, controls 8px, pill fully round and used for one element (the announcement). Code wells are a fill with no border. The library table keeps its own 6px border (it is the user's component).

## Components

### The pill
A link, 34px tall (44px on a phone), border and a translucent card fill: a Signal Blue tinted label "Pre-release" and the text "Base UI, Radix and React Aria", with an arrow. It states a true fact (three bases, pre-release) and links to "Find your base". It never says "new" and carries no count.

### Actions
Primary: Signal Blue fill, 44px high, 8px radius, label and arrow. Secondary: card fill, 1px border, same size. Both press with a 3% scale (transform only). In the hero: "Get started" (carries the chosen base to the guide) and "View on GitHub". In the band: "Installation guide" and the same GitHub link.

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
Card-filled, bordered tiles. The URL tile has a faint blue wash from its top corner and live key rows (values as blue chips); neutral tiles for installed files (the real registry output for the chosen base), markup (live checks and test links) and scope (Today and Planned badges).

## Do's and Don'ts

### Do:
- **Do** keep the live table directly under the first actions on every width.
- **Do** keep every claim attached to something the visitor can operate, read or open (a test link, a file, the live DOM).
- **Do** mark planned work "Planned" and today's work "Today".
- **Do** give any blue fill its foreground token, and check both themes.
- **Do** animate only transform and opacity, and turn every effect off under `prefers-reduced-motion`.

### Don't:
- **Don't** add a kicker or a number above a heading. (The pill is a link with a fact in it, not a label for the heading.)
- **Don't** use gradient text, drop shadows, or a second accent hue.
- **Don't** invent numbers, logos, testimonials, star counts or "trusted by".
- **Don't** wrap feature icons in tiles or float six equal cards; the grid is one ruled block.
- **Don't** let the landing's blue or fonts leak into the copied library components. The docs take only the accent (links, the active sidebar row, focus ring).
