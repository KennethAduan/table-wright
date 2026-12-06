---
name: Tablewright landing
description: A live data table in a window on one orange marking plate; everything else is shadcn neutrals.
colors:
  field-orange: "oklch(0.72 0.18 52)"
  field-orange-dark-theme: "oklch(0.68 0.18 50)"
  field-ink: "oklch(0.17 0.04 45)"
  brand-orange: "oklch(0.646 0.194 41)"
  brand-orange-dark-theme: "oklch(0.74 0.16 52)"
  field-rule: "oklch(0.17 0.04 45 / 0.13)"
  ground: "var(--background)"
  window: "var(--card)"
  window-muted: "var(--muted)"
typography:
  display:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Fira Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.25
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
  window: "16px"
  plate: "24px"
  tile: "16px"
  control: "8px"
spacing:
  plate-inset: "8px"
  plate-padding: "12px"
  gap: "12px"
components:
  plate:
    backgroundColor: "{colors.field-orange}"
    textColor: "{colors.field-ink}"
    rounded: "{rounded.plate}"
  window:
    backgroundColor: "{colors.window}"
    rounded: "{rounded.window}"
  url-tile:
    backgroundColor: "{colors.field-orange}"
    textColor: "{colors.field-ink}"
    rounded: "{rounded.tile}"
  neutral-tile:
    backgroundColor: "{colors.window}"
    rounded: "{rounded.tile}"
---

# Design System: Tablewright landing

> Written from the built page, the day it was redesigned. `PRODUCT.md` holds product truth; this file holds the look. Landing only: the library components stay on the user's shadcn tokens.

## Overview

**Creative North Star: "The Marking Plate"**

A workshop floor is marked in one loud paint so everyone sees where the work goes. The landing is that: one signal-orange plate, with the real Data Table set in a window on top of it. The table is the picture. Ink-dark type sits straight on the orange; the rest of the page is shadcn neutrals so both themes work and the orange keeps its force.

The page proves one claim in the open: your sort is the URL. A preset or a header click changes the table, a beam runs from the sorted header to its `sort=` token in the address bar, and the address bar rings once. Everything below the plate is a bento of unequal tiles, each holding one real artifact (the live URL, the live markup check, the installed files, what is not built yet).

**Key Characteristics:**
- Committed colour: one orange field carries the hero, one tile, and the closing slab. Never sprinkled.
- Product as hero: the live table comes first at every width, framed like a browser window.
- Neutral, token-driven everything else. No new palette in dark mode: the plate is the same object in both themes.
- Motion only where it explains state: one beam, one ring, one press. All off under reduced motion.

## Colors

Strategy: **Committed.** One saturated orange owns whole regions; ink and shadcn neutrals do the rest.

### Primary
- **Signal Orange** (`oklch(0.72 0.18 52)`, `--field`; dark theme `oklch(0.68 0.18 50)`): the plate, the URL tile, the closing slab. Ink on it is 6:1 or more.
- **Brand Orange** (`oklch(0.646 0.194 41)`, `--brand`; dark `oklch(0.74 0.16 52)`): small, bold state marks on the neutral window: the sorted-header outline, the beam, the `sort=` token tint, the pressed-preset ring. Deeper than the field, so a line reads on it and on the window.

### Neutral
- **Plate Ink** (`oklch(0.17 0.04 45)`, `--field-ink`): all type on the orange, in both themes. Secondary text on the plate uses it at 90% alpha, never grey.
- **Ledger Rule** (`--field-rule`, ink at 13%): vertical column rules on the plate, like a ruled ledger.
- **Window and tiles**: `--card`, `--muted`, `--background`, `--border` from the shadcn tokens.

### Named Rules
**The One Field Rule.** Orange is a surface, not a decoration. If a region is orange it owns the region. Small orange (Brand Orange) only marks a state that is true right now.
**The Ink Rule.** Text on orange is ink, tinted from the field's hue. Never white, never grey.

## Typography

**Display and body font:** Fira Sans (400, 500, 600, 700), with the system sans as fallback.
**Data font:** Fira Code Variable, for the address bar, URL tokens, commands, file names and code only.

**Character:** a sturdy humanist sans in tight bold for the headlines; a coding mono used for what really is data.

### Hierarchy
- **Display** (700, `clamp` 2.125rem to 3.5rem, 1.02, -0.03em): the h1 on the plate; the closing h2 goes to 3.75rem.
- **Headline** (700, 1.875rem to 3rem, 1.1, -0.025em): the bento h2.
- **Title** (700, 1.25rem to 1.875rem): tile headings.
- **Body** (400, 1rem to 1.125rem, 1.6): at most 65ch; never under 14px anywhere on the page.
- **Label** (500, 0.875rem): switches, presets, badges, links.
- **Data** (400, 0.875rem): everything mono.

### Named Rules
**The 14 Rule.** No text on the landing is under 14px, badges and inline code included.

## Layout

A 96rem-wide plate inset 8px (phone) to 16px from the page edge, on a 6-column ledger rule (12 from 768px). From `lg` the plate is a 12-column grid: copy and install in 4 columns on the left, the window in 8 on the right, install under the words. On a phone the order is words, window, install; the window's header and two rows are in the first 844px. The bento is a 6-column grid with unequal spans: URL (4), installed files (2, two rows tall), markup check (2), scope (2). Gaps are 12px (16px from `sm`). More space above a heading than below it.

## Elevation & Depth

Flat tiles with a 1px border or a fill, never both. One lifted object: the window, with a single soft offset shadow (`0 28px 60px -24px oklch(0.2 0.08 40 / 0.55)`), because it sits on the plate and must come forward. No glass, no glow halos.

## Shapes

Plate 24px, window and tiles 16px, controls 8px, pills only for small chips. Code wells are a fill with no border, so they do not read as cards inside cards. The library table keeps its own 6px border (it is the user's component).

## Components

### The window
A card with an address bar (live URL, tokens split on `&`, the `sort=` token tinted, Copy URL), a row with the Preview/Source switch and the Base switch, a row of presets, the table, and a footer of live checks plus what a shared link carries. The sorted header carries a 2px Brand Orange inset outline.

### Presets
Three outline buttons ("Sort by title", "Open tasks", "Newest first") that write the table's own URL keys. Pressed = filled, with a Brand Orange ring; press again to clear. "Clear" shows only when there is state. A polite status region announces each change.

### The beam
Three 2px segments (up from the header, across a lane just above the header, up to the token) draw once in sequence by transform, then rest at 55% opacity as a connector. A shared link that already has a sort shows the resting connector without drawing.

### Border beam
An arc travels once round the address bar's edge when the URL really changes (rotate and opacity only).

### Install command
A card-coloured line on the plate with a filled Copy button: the page's one dominant action. Link row: Find your base, Check your alias, Installation guide.

### Bento tiles
Orange URL tile with live key rows; neutral tiles for installed files (the real registry output for the chosen base), markup (live checks and test links), scope (Today and Planned badges). "The ten rules" is a disclosure below.

## Do's and Don'ts

### Do:
- **Do** keep the live table the first thing on every width.
- **Do** keep every claim attached to something the visitor can operate, read or open (a test link, a file, the live DOM).
- **Do** mark planned work "Planned" and today's work "Today".
- **Do** animate only transform and opacity, and turn every effect off under `prefers-reduced-motion`.

### Don't:
- **Don't** add a kicker or a number above a heading.
- **Don't** use orange as an accent sprinkled on neutral cards; give it a region or use Brand Orange for a live state.
- **Don't** invent numbers, logos, testimonials or benchmark claims.
- **Don't** let the landing's orange or fonts leak into the copied library components.
