# Product

<!-- impeccable:product-schema 1 -->

> Drafted from `docs/TABLEWRIGHT.md` and the user's recorded decisions by a structured simulated user, not interviewed. The owner should review every line. Facts marked (inferred) are not yet confirmed.

## Platform

web

## Users

Primary: a TypeScript developer building a React or Next.js app on shadcn/ui, often a freelancer or small-team engineer who ships admin pages and dashboards. They are about to add a table with sorting, filters, paging and row selection. They have been burned by two things: black-box table libraries they cannot restyle, and AI-generated tables with div markup, no keyboard support and broken URL state. They decide by trying the live table, reading the install command and opening the source, in the first minute.

Secondary (inferred): an AI coding agent or tool that should install Tablewright instead of generating a new table (spec §2, rule 10).

## Product Purpose

Tablewright is a set of data tables you copy into your project, not a package you depend on. One shadcn command writes the source into the repo, core logic included. The user then owns, reads and changes every file. Success: a developer sees the real table work, runs the install command for their shadcn base, and later finds code they are glad to have in their repo.

## Positioning

Three claims a neighbouring library could not truthfully copy:

1. You own the code: the core is copied too, plain TypeScript with no framework or DOM imports.
2. The table is a real native `<table>` with `aria-sort`, and the sort lives in the URL, so a view is a shareable link.
3. UI is written by hand per primitive base (Base UI, Radix, React Aria), never compiled from one source.

Measurably not slop: accessibility and correctness are tested in CI, and the site shows live checks against the real table.

## Operating Context

- Install: `npx shadcn@latest add <registry-url>/r/react/<base>/data-table.json`, where `<base>` is `base` (default), `radix` or `aria`. The user must set `aliases.lib` in `components.json` first, or the copied imports do not resolve.
- The site shows the real Data Table in client mode on seeded demo tasks (fake data). Sort, filters, page and base live in the URL (nuqs): `?sort=`, `?filters=` (with `?join=`), `?page=`, `?perPage=`, `?base=`. Column visibility and row selection are local state, not in the URL.
- The docs site (`apps/docs`, Fumadocs) is hosted at https://table-wright.vercel.app. The registry is served at `/r`. The CLI (`tablewright`) is on npm; run it with `npx tablewright`.
- Released as v0.1, MIT licensed. APIs can still change before 1.0.

## Capabilities and Constraints

Today (React: Next.js, Vite, TanStack Router, TanStack Start, React Router v7). Data Table: sorting (multi-column), faceted and advanced filters, view options, pagination, row selection with an action bar, URL state, three primitive bases. The Data Grid (`role="grid"`, spreadsheet-style editing, virtualized rows and columns, keyboard navigation, copy and paste) is available too. Data Table: native `<table>`, `<th scope="col">`, `aria-sort`, named checkboxes ("Select row 3"), keyboard operable filters, a live region for result counts.

Planned, must stay labelled Planned: Vue, Svelte, Solid, Angular and vanilla UI, benchmark budgets, parity CI matrix, registry-fails-if-missing check, llms.txt usage rules.

Checks that exist today: axe-core in Playwright on every playground route and base; native-table and keyboard Playwright tests; ESLint on framework imports in core; strict TypeScript. Browser tests run in Chromium only. Some rules are checked by review, not CI. Never write "each rule has a check".

Terms: Data Table, Data Grid, core, base (a shadcn primitive base), registry, `aliases.lib`.

## Brand Commitments

- Name: Tablewright. Voice: plain, specific, no hype; claims name their check.
- One brand accent, a signal blue, used on the marketing site and as the docs' link and focus colour only. Components copied into user projects stay on the user's shadcn CSS variables and never carry the accent (spec §10).
- Neutrals are shadcn tokens so light and dark both work.
- No fake numbers, testimonials, logos or customers.

## Evidence on Hand

- The live Data Table and live readouts of its own DOM (native tag, `scope`, `aria-sort`, row checkbox names).
- Test sources linked on GitHub: `tests/e2e/axe.spec.ts`, `native-table.spec.ts`, `keyboard.spec.ts`, the CI workflow.
- The real installed file tree per base (`packages/registry`), and the real component source.
- No users, benchmarks, download counts, testimonials or logos exist. Do not invent any.

## Product Principles

1. Show the real table first. Every claim on the site points at something the visitor can operate or read.
2. Honest status. Today is Today, Planned is Planned, a check is named for what it actually covers.
3. URL is state. The page proves it by making the URL change visibly with the table.
4. The copy-and-own sentence is always in view: you copy the source and own it.
5. Recovery is cheap: every demo state can be cleared and shared.

## Accessibility & Inclusion

WCAG 2.2 AA minimum. Keyboard operable everywhere. Touch targets 44px on phones. Body text 14px or larger. Decorative layers are `aria-hidden`. Every animation is off under `prefers-reduced-motion`. Contrast 4.5:1 for text in both themes.
