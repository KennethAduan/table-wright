# Framework fixtures

One minimal app per supported setup. Each renders the Data Table and the Data Grid, wrapped in the nuqs adapter of its framework, and is built and served by the Playwright suite in `tests/e2e/frameworks.spec.ts`.

| Folder | Setup | nuqs adapter | Port |
| --- | --- | --- | --- |
| `vite` | Vite + React, no router | `nuqs/adapters/react` in `src/main.tsx` | 4101 |
| `tanstack-router` | Vite + TanStack Router (file-based) | `nuqs/adapters/tanstack-router` in `src/routes/__root.tsx` | 4102 |
| `tanstack-start` | TanStack Start (SSR) | `nuqs/adapters/tanstack-router` in `src/routes/__root.tsx` | 4103 |
| `react-router` | React Router v7, framework mode (SSR) | `nuqs/adapters/react-router/v7` in `app/root.tsx` | 4104 |

## How the code gets in

The fixtures do not import the workspace packages. `install.ts` (run first by each `build` script) gets the code the way a user does: the built registry (`apps/docs/public/r`) through the real `tablewright` CLI (`init`, then `add data-table data-grid`), with shadcn stubbed as in `packages/cli/src/e2e` so it needs no network. The copied code, the shadcn theme and `demo.tsx` land in git-ignored folders of the fixture. It then fails the build if the CLI's printed adapter step does not name the file and import the fixture uses, so the CLI and the fixtures cannot drift apart.

The two TanStack fixtures also keep search values as strings (`parseSearch`/`stringifySearch` on the router), as the docs say: TanStack's default JSON parsing breaks the `filters` URL value, and the filter tests in `tests/e2e/frameworks.spec.ts` fail without it. `demo.tsx` has a `history: "push"` button for the back-button test.

The only workspace imports are the stub's copies of the shadcn components from `packages/ui-base` (what `shadcn add` produces) and the theme CSS from `packages/ui-base/src/styles/globals.css`.

## Run one

```sh
bun run registry:build && (cd ../../packages/cli && bun run build)   # once
cd vite && bun run build && bun run preview                         # http://localhost:4101
```

`bun run build` also type-checks the fixture. There is no `lint` script: most of the code is generated.

Base UI is the only base here. The three bases are covered by `tests/e2e` and by the CLI end-to-end test; what these fixtures prove is the router and the SSR.
