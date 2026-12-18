# @fixtures/vite

Vite 8 + React 19, no router. `src/main.tsx` wraps the app in `NuqsAdapter` from `nuqs/adapters/react`. Single-page app: nothing renders on a server. See [../README.md](../README.md).

- `bun run build`: installs Tablewright from the registry, type-checks, `vite build`.
- `bun run preview`: serves `dist/` on port 4101.
