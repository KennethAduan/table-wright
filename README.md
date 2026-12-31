# Tablewright

Data Table and Data Grid components for React that you copy into your project as source code, the way shadcn/ui works. You own every line.

- **Data Table:** a native `<table>` with sorting, filters and pagination. Its state lives in the URL, through nuqs.
- **Data Grid:** a spreadsheet-style grid with row and column virtualization, keyboard navigation, cell editing, copy and paste, and a context menu.
- **Works on:** Next.js (App and Pages Router), Vite, TanStack Router, TanStack Start and React Router v7 (framework mode). The nuqs adapter step differs per setup; see the [installation guide](https://table-wright.vercel.app/docs/installation#add-the-nuqs-adapter).
- **Three shadcn bases:** Base UI (`base`, the default), Radix (`radix`) and React Aria (`aria`).
- **Built on:** TanStack Table v9, shadcn/ui and Tailwind CSS. It uses your shadcn theme, with no colors of its own.

Docs and live demos: **https://table-wright.vercel.app/docs**

> **Status: released (v0.1).** The shadcn registry is live. The `tablewright` CLI is on npm: run it with `npx tablewright`. React is supported on Next.js, Vite (no router), TanStack Router, TanStack Start and React Router v7 (framework mode). The end-to-end tests run the Next.js App Router, and one fixture each (`tests/frameworks`) for the others; nuqs calls its TanStack Router adapter experimental. There is no Next.js Pages Router fixture, and React Router v8 is guidance only, not a fixture. Other frameworks are not built.

## Install

1. Set `aliases.lib` (for example `@/lib`) in your `components.json`.
2. Find your base: run `npx shadcn@latest info --json` and read `config.base`.
3. Run the one command for that base:

```bash
# Base UI (config.base is "base")
npx shadcn@latest add https://table-wright.vercel.app/r/react/base/data-table.json
# Radix (config.base is "radix"; legacy new-york and default styles are Radix)
npx shadcn@latest add https://table-wright.vercel.app/r/react/radix/data-table.json
# React Aria (config.base is "aria")
npx shadcn@latest add https://table-wright.vercel.app/r/react/aria/data-table.json
```

4. Wrap your app in the nuqs adapter, as shown in the [installation guide](https://table-wright.vercel.app/docs/installation#add-the-nuqs-adapter). The Data Grid needs no adapter: install it with `data-grid.json` in place of `data-table.json`.

Other ways to install:

- **AI agents:** each docs page has a Markdown version and a "Copy prompt for your agent" button. Agents can also read [`/llms.txt`](https://table-wright.vercel.app/llms.txt) and [`/llms-full.txt`](https://table-wright.vercel.app/llms-full.txt).
- **shadcn MCP server:** add a `@tablewright` entry to your `components.json` registries, then let your agent search and install through shadcn's MCP server. See [AI agents and MCP](https://table-wright.vercel.app/docs/installation/ai-agents).
- **Tablewright CLI:** `init`, `add`, `diff`, `update` and `list`, with version stamps, so you can pull in upstream changes without losing your edits. Run it with `npx tablewright`; see [the CLI page](https://table-wright.vercel.app/docs/installation/cli).

## Repository

| Path                                      | What it is                                                                                                                       |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `packages/core`                           | Framework-free TypeScript: filters, sorting, URL state, columns, and the grid's selection, keyboard, editing and clipboard logic |
| `packages/react`                          | The React Data Table and Data Grid. Hooks are shared; UI files have one copy per base                                            |
| `packages/ui-base`, `ui-radix`, `ui-aria` | Stock shadcn components for each base                                                                                            |
| `packages/registry`                       | Builds the shadcn registry JSON into `apps/docs/public/r`                                                                        |
| `packages/cli`                            | The `tablewright` CLI                                                                                                            |
| `apps/docs`                               | The docs site (Next.js, Fumadocs), which also serves the registry                                                                |
| `apps/playground`                         | Demo app: a 100,000-row grid and the tables for each base                                                                        |
| `tests/e2e`                               | Playwright end-to-end and axe accessibility tests                                                                                |
| `benchmarks`                              | Local grid benchmarks for scroll, edit and paste                                                                                 |

The product spec is [`docs/TABLEWRIGHT.md`](docs/TABLEWRIGHT.md). Contributor and agent rules are in [`AGENTS.md`](AGENTS.md).

## Develop

You need Node.js 24 or later and bun 1.4.4.

```bash
bun install
bun run dev              # playground on http://localhost:3000, docs on http://localhost:3001
```

| Command                  | What it does                                                    |
| ------------------------ | --------------------------------------------------------------- |
| `bun run build`          | Builds every app and package, including the registry            |
| `bun run lint`           | ESLint, including `@shadcn/lint` for the design rules           |
| `bun run check-types`    | TypeScript checks                                               |
| `bun run test`           | Vitest unit tests (the React tests run against all three bases) |
| `bun run e2e`            | Playwright end-to-end tests and the CLI end-to-end tests        |
| `bun run bench`          | Grid benchmarks (local only, not run in CI)                     |
| `bun run registry:build` | Rebuilds only the registry JSON                                 |

## License

[MIT](LICENSE)
