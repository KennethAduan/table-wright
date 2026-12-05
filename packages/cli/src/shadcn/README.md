# shadcn

Everything the CLI asks shadcn for.

## Public API

- `readShadcn(cwd, manager, run, baseOverride?)`: runs `shadcn info --json` and returns `{ base, aliases, resolvedPaths }`. The base is `config.base` as shadcn resolved it; `components.json` has no raw `base` field and legacy styles (`new-york`, `default`) resolve to `radix`. Throws when there is no `components.json`, when shadcn reports no base, or for a base other than `base`, `radix` and `aria`.
- `defaultPaths(project)`: `{ core, components }` next to shadcn's `lib` and `components` folders, relative to the project.
- `coreAlias(project, log?)`: the import specifier of the core folder: shadcn's `aliases.lib` plus `/tablewright` (the alias and `resolvedPaths.lib` are a pair, so the alias' name does not matter). Throws when the project's own TypeScript (`ts.resolveModuleName` with its tsconfig) leads that import somewhere else; logs a note and skips the check when the project has no `typescript` 5 or 6 (TypeScript 7 has no such API) or no tsconfig.
- `missingComponents(names, project)`: the components not in the `ui` folder. `addComponents(names, project, manager, run)`: `shadcn add --yes -- <names>` for the components not yet in the `ui` folder; returns the names it asked for. Names are validated first.
- `shadcnCommand(manager)`: `bunx --bun shadcn@latest`, `pnpm dlx shadcn@latest`, `yarn dlx shadcn@latest` or `npx shadcn@latest`; `TABLEWRIGHT_SHADCN` replaces it (words split on spaces, or a JSON array of strings when a path has spaces).

Paths come from shadcn's own `resolvedPaths` (with `cwd` as shadcn resolved it, so a symlinked project folder still works).

```ts
const shadcn = await readShadcn(cwd, "bun", run);
shadcn.base; // "radix" for style "new-york"
```
