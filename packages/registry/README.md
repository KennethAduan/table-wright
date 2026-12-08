# @repo/registry

Builds the shadcn-compatible registry from the source in `packages/core/src` and `packages/react/src/data-table` and `packages/react/src/data-grid` (spec §12). The output goes to `apps/docs/public/r/` and is served at `/r` of the deployed docs site. That URL is `CANONICAL_REGISTRY_URL` (`canonical.ts`): set `TABLEWRIGHT_REGISTRY_URL` (default `https://table-wright.vercel.app/r`) when you run the build. It is generated and not committed.

```sh
bun run registry:build        # from the repo root
```

`bun run build` runs it before the docs build (turbo task `registry:build`, wired in `apps/docs/turbo.json`).

## Output

One folder per base, because the UI files differ per base (see `packages/react/src/data-table/README.md`):

```
r/react/<base>/            base | radix | aria
  registry.json            every item without file contents (what `tablewright list` reads)
  core.json                registry:lib        all of packages/core/src
  use-data-table.json      registry:hook       the hook and its pure helpers
  data-table.json          registry:component  table, header, pagination, select, view options, toolbar, filters, action bar, skeleton
  data-table-advanced-filter.json  registry:component  the rule builder
  use-data-grid.json       registry:hook       the grid hook and its edit helpers
  data-grid.json           registry:component  the grid view, cell editors and context menu
```

`shadcn add <registry-url>/react/base/data-table.json` (or `data-grid.json`) installs the item and, through `registryDependencies`, the items it needs (`core`, plus `use-data-table` or `use-data-grid`) and the shadcn components.

Every item has:

- `dependencies`: npm packages as `name@version`, versions from `packages/react/package.json`. `react` and `react-dom` are left out.
- `registryDependencies`: shadcn component names (found from `@repo/ui-<base>/components/<name>` imports) and the other Tablewright items as `<registry-url>/react/<base>/<item>.json`.
- `files[]`: `path` (the logical path used in the stamp, such as `core/filters/operators.ts` or `react/data-table/data-table.tsx` or `react/data-grid/use-data-grid.ts`), `type`, `target` and `content`.
- `meta`: `{ version, base }`. The version is this package's `version`.

Tests (`*.test.ts`) and READMEs are never copied.

## Rewrite rules

| In the source | In the registry output |
|---|---|
| `@repo/ui-<base>/components/<name>` | `@/components/ui/<name>` |
| `@repo/ui-<base>/lib/utils` | `@/lib/utils` |
| `@tablewright/core` | `@/lib/tablewright` |
| `../<file>` inside `base/`, `radix/` or `aria/` | `./<file>`: the base folder is flattened into its feature folder (`data-table/` or `data-grid/`) |
| `./<file>` | unchanged |

The build throws on any other `@repo/*` or `@tablewright/*` import, on a base importing another base's UI package, and on an npm package that `packages/react/package.json` does not list.

`target` uses shadcn's placeholders: `@lib/tablewright/<path>` for core files and `@components/tablewright/<feature>/<file>` (`data-table` or `data-grid`) for the rest. shadcn resolves `@lib/` and `@components/` to the user's own `aliases.lib` and `aliases.components` folders (so `src/shared/tablewright` when `aliases.lib` is `~/shared`), and it rewrites the `@/lib/...` imports to the same aliases, so a plain `shadcn add <url>` gets files and imports that agree. The Tablewright CLI resolves the same placeholders to the paths in `tablewright.json` and the aliases in `components.json`. The CLI refuses a `target` that does not start with one of them or that climbs out with `..`.

## Version stamp

Every file starts with the two lines from spec §11. The second line links to the CLI guide on the site (`CANONICAL_REGISTRY_URL` without `/r`), because the CLI is not on npm yet; the CLI only reads the first word of it, `// You own this file.`:

```ts
// tablewright: core/filters/operators.ts@0.1.0 (sha:3f9a1c2)
// You own this file. To pull in upstream changes, run the CLI from a clone: https://table-wright.vercel.app/docs/installation/cli
```

`sha` is the first 7 hex characters of the SHA-256 of the body (the file without these two lines), as LF text without a BOM: CRLF line endings and a BOM do not make a file "edited". Any other rewrite does, for example a formatter that changes the file. The CLI writes its own stamp when it rewrites imports for the user's aliases, so the hash always matches the file as copied. `shadcn add <url>` does not keep the stamp, so the CLI treats those files as user-owned.

The stamp's `sha` is also how `tablewright diff` and `update` tell whether upstream changed since you copied a file. The old version of a file is not served by the registry: the CLI saves what it wrote in the project (`.tablewright/base.json`) for the three-way merge, so the registry needs no versioned paths.

## Public API

- `buildRegistry({ root, outDir })` (`build.ts`): writes the output and returns the items per base.
- `addStamp`, `parseStamp`, `isEdited`, `shortSha`, `normalizeText` (`stamp.ts`).
- `mapSpecifiers`, `listSpecifiers` (`rewrite.ts`): the import rewriting the CLI reuses.
- `BASES`, `CANONICAL_REGISTRY_URL`, the alias and target constants (`canonical.ts`).

## Adding a file

Put it in the `shared` or `perBase` list of one item in `src/items.ts` (each item names its `feature` folder). A shared file imports `@repo/ui-base/...`; the build rewrites that for every base. The tests fail when a source file is in no item, when an import does not resolve inside the item or its dependencies, or when a base is missing a file.
