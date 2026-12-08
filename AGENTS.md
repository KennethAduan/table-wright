<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# Agent workflow

## Model roles

- Development and testing: use Claude Sonnet for implementation work. Use Claude Haiku for fast, simple tasks such as running tests, small fixes, lookups and checks.
- Review: use Codex for every code review. Do not let the agent that wrote the code also review it.

## Subagents (T3 Code)

- Run subagents through T3 Code. Use `delegate_task` so each child shows up as its own T3 Code thread.
- Pick the child model by role: Sonnet or Haiku for development and testing, Codex for review.
- Give each child a clear, narrow brief: the goal, the files to read, and what is out of scope.

## Browser testing

- Use the T3 Code browser (`preview_*` tools, such as `preview_open`, `preview_act`, `preview_snapshot`) for all browser testing.
- Do not use other browser tools (Chrome DevTools MCP, Playwright, external browsers) unless the user asks for them.
- Close any preview tab you opened when the test is done.

# Coding approach

- Use the `/ponytail` skill for every coding task: the smallest change that fully solves the task. No code "for later".
- The product spec is `docs/TABLEWRIGHT.md`. Read the sections that touch your task before you start.
- Package manager is **bun** (the spec says pnpm; the repo uses bun). Run scripts with `bun run`, add deps with `bun add`.
- Docs site (`apps/docs`) uses **Fumadocs** (Next.js App Router + MDX). Follow Fumadocs conventions for content, navigation and search; do not hand-roll a docs framework.

# Feature-based architecture

Code is grouped by feature, not by file type. One feature = one folder that holds everything for that feature.

```
packages/core/src/
  filters/
    README.md          # required: feature docs
    operators.ts
    evaluate.ts
    filters.test.ts    # tests live next to the code they test
  sorting/
  url/
  columns/
  index.ts             # the only barrel file
```

Rules:

- Every feature folder **must** have a `README.md`. It says what the feature does, its public API, and one usage example. Update it in the same change as the code.
- Tests sit inside the feature folder as `*.test.ts`. The registry build skips them when it copies code to users.
- A feature imports another feature only through that feature's public files, never its internals.
- No `utils/`, `helpers/` or `types/` dump folders. Shared code goes in the feature that owns it.
- The same rule applies to `packages/react/src/` (`data-table/`, `data-grid/`) and any later framework package.

## Primitive bases

Tablewright supports three shadcn bases: Base UI (`base`, the default), Radix (`radix`) and React Aria (`aria`). Each has a UI package: `@repo/ui-base`, `@repo/ui-radix`, `@repo/ui-aria`.

- A UI file in `packages/react/src/<feature>/` stays shared only if every shadcn component it uses has the same API in all three bases. Shared files import from `@repo/ui-base`.
- Every other UI file has one copy per base in `base/`, `radix/` and `aria/` subfolders. Same file names, same exported names and props. Each copy imports only its own `@repo/ui-<base>` package.
- Hooks and pure helpers (`use-data-table.ts`, `sort-state.ts`, `page-sizes.ts`) are always shared, so behavior cannot drift.
- The Vitest suite runs against every base. Change a per-base file, change its siblings and run the tests.
- The registry and CLI copy only the user's base and rewrite `@repo/ui-<base>/...` to the user's aliases. `components.json` has no raw `base` field, so the CLI uses the `base` shadcn itself resolves from its config. Do not prefix-match `style`: legacy `new-york` and `default` are Radix.
- The Data Table is always a native `<table>`, in every base (spec §2 rule 1). shadcn's `aria` table is React Aria's `role="grid"`, so `aria/data-table.tsx` renders native elements and uses `@repo/ui-aria` only for interactive parts.

# UI design

- Use the `/ui-ux-pro-max` skill for every UI task: layout, interaction patterns, icons, accessibility and UX checks. Run its `--stack shadcn` and `--domain ux` / `--domain icons` searches before building a component.
- Build from shadcn components, not custom markup: `DropdownMenu`, `Drawer`, `Dialog`, `Popover`, `Command`, `Sheet`, `Tooltip`, `Badge`, `Skeleton` and the rest. Add a missing one with `bunx shadcn@latest add <name>` in each `packages/ui-<base>` package, so all three bases have it.
- Pick the shadcn component that fits the screen size: for example a `Dialog` or `Popover` on desktop and a `Drawer` on mobile for the same filter or action.
- `@shadcn/lint` enforces these rules (no raw colors, arbitrary values, inline styles or restyled shadcn components) in `bun run lint`. Fix findings; for a real exception in app code, use a one-line `eslint-disable-next-line` with a reason. Files in `packages/react` and `packages/core` are copied into users' projects, so they ship no `eslint-*`, `global` or `exported` comments at all (a user's ESLint may not know the rule): put exceptions in that workspace's lint config. The registry test enforces it.
- Icons: `lucide-react` only (the shadcn icon library). Icon-only buttons need an `aria-label`; decorative icons get `aria-hidden`. No emoji as icons.
- Do not hardcode colors or ship a custom palette. Tablewright styles on top of the user's shadcn CSS variables (spec §10), so `/ui-ux-pro-max` color and font output is advice for the playground and docs only, never for copied components.
