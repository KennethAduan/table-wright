# @fixtures/react-router

React Router v7 in framework mode (`@react-router/dev`, `ssr: true`), as `create-react-router` scaffolds it. `app/root.tsx` wraps `<Outlet />` in `NuqsAdapter` from `nuqs/adapters/react-router/v7`. React Router v8 uses `nuqs/adapters/react-router/v8` (nuqs re-exports the v7 adapter); library and data mode are not covered here. The page is server-rendered: the e2e suite checks the HTML and the hydration. See [../README.md](../README.md).

- `bun run build`: installs Tablewright from the registry, `react-router build`, type-checks.
- `bun run preview`: `react-router-serve` on port 4104.
