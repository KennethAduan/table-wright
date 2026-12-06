---
version: 2
slug: "app-home-page-tsx"
primary_target: "app/(home)/page.tsx"
related_targets: []
---

# Surface brief: landing (`/`)

Mode: Persuade. Visitor: a React/shadcn developer evaluating a table in under a minute.
Job: believe it is real and owned, run the install command for their base.
Proof: the live Data Table, live readouts of its own DOM, the real source and file tree, linked tests. No fake numbers, logos, testimonials, star counts or "trusted by". Planned stays Planned.
Constraints: dark first (default theme dark) with a designed light theme; the CTA is in the first viewport on a 390x844 phone and the framed table starts within about 1.5 screens; neutrals are shadcn tokens; the accent is one signal blue (`--brand`, `--brand-solid`); motion is transform/opacity only and off under reduced motion; no kicker above headings, no section numbers, no gradient text, no drop shadows.

## Direction contract

THESIS: A dark page with one soft blue light behind the one real object: the live Data Table in a framed product window. The page proves one claim in the open: your sort is the URL.
OWN-WORLD: "The Lit Window", pinned by the owner (modern SaaS in the style of Linear and Vercel). Near-black shadcn ground, Fira Sans 700 display, Fira Code for data, Signal Blue on the key phrase, the primary button and live-state marks, two soft radial glows (top edge, behind the window), ruled grids with 1px borders.
STORY: The visitor reads the pill (pre-release, three bases), the headline, and sees two actions and the install command for their base. The framed table is right below: they press "Sort by title", a beam runs from the sorted header to `sort=title.asc` in the address bar, and they learn state is a link. They scroll: six plain claims in a ruled grid, then proof (live URL keys, the files they would own, the live markup check, what is not built yet), then a closing band with the same command, then a four-column footer.
SECTIONS: hero (pill, h1, sentence, actions, install command, framed window) / feature grid (6, lucide icons) / proof bento / closing band / footer.
FIRST VIEWPORT: Desktop 1440x900: centered headline and both actions, the install command, and the top of the window. Phone: pill, headline, sentence, both actions stacked, the command; the window starts at the bottom edge.
FORM: Centered SaaS hero with product as the framed picture; preset buttons, a one-shot Animated Beam and Border Beam kept from the previous build.
PIN: direction pinned whole by the owner in the redesign request; no concept roll was run.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review and DESIGN.md.
