# tablewright (CLI)

Copies Tablewright Data Tables into your project as source code (spec §11). Not published to npm yet: `private` is set until the first release.

```sh
tablewright init                 # detect the project, write tablewright.json, copy the core
tablewright add data-table       # copy an item and install what it needs
tablewright list                 # items and the versions you have
```

`diff` and `update` are not built yet.

Options: `--registry <url|folder>` (also on `init`; default `https://tablewright.dev/r`, or `registry` in `tablewright.json`), `--base base|radix|aria` (`init`), `--force` (`init`), `--no-install` (`add`), `--cwd <dir>` (relative paths are resolved first, so the lockfile search starts in the right folder).

## Local use

```sh
bun run registry:build                        # writes apps/docs/public/r
(cd packages/cli && bun run build)           # writes packages/cli/dist/index.js
cd your-next-app
node /path/to/table-wright/packages/cli/dist/index.js init --registry /path/to/table-wright/apps/docs/public/r
node /path/to/table-wright/packages/cli/dist/index.js add data-table
```

`init` saves the `--registry` you give it in `tablewright.json`, after the core is installed: a failed `init` leaves no config, and running it again starts over. `--registry` takes an https URL (plain http only for `localhost`, `127.0.0.1` and `[::1]`, also across redirects), a `file://` URL or a folder. Dependencies between items are written as `https://tablewright.dev/r/...` URLs in the registry and are read from the registry you pass instead.

## What it does

- **Framework.** `package.json` decides. `react` or `next` gives `react`. Vue, Svelte, Solid and Angular print "not supported yet".
- **Base.** It runs `shadcn info --json` (through your package runner: `bunx --bun`, `pnpm dlx`, `yarn dlx` or `npx`, `shadcn@latest`) and reads `config.base`. shadcn loads and normalises `components.json` itself, so legacy styles such as `new-york` and `default` come back as `radix`. The CLI never prefix-matches `style`. `--base` must equal that base: `init` stops when it differs, unless you pass `--force`, which prints a warning that the primitives will be mixed. `add` checks the saved base against shadcn's again before it copies anything, when it will install shadcn components.
- **Paths.** `init` puts the core in `<shadcn lib>/tablewright` and the components in `<shadcn components>/tablewright` (`src/lib/tablewright` and `src/components/tablewright` in a `src/` project) and stores the import alias of the core in `tablewright.json` (`aliases.core`). The alias is shadcn's `aliases.lib` plus `/tablewright`, checked with your project's own TypeScript (`typescript` 5 or 6 in `node_modules`) and `tsconfig.json`, so exact paths beat wildcards as in the compiler; without them the check is skipped with a note. The registry's `@lib/` and `@components/` targets are resolved to these folders, and a target that would leave them (`..`, an absolute path, a symlink out of the folder) is refused before anything is written.
- **Imports.** The registry uses shadcn's default names. `add` rewrites `@/components/ui/<x>` to your `aliases.ui`, `@/lib/utils` to your `aliases.utils` and `@/lib/tablewright` to `aliases.core`.
- **Edited files.** Each file gets a stamp (`// tablewright: <path>@<version> (sha:<hash>)`) of the body as written. A file whose body no longer matches its stamp, or that has no stamp, is skipped with a message. A stamped, unedited file is replaced when the registry has newer content. CRLF line endings and a BOM are ignored when the hash is checked; any other rewrite counts as an edit, so a formatter that changes a copied file makes it "edited". Files from a plain `shadcn add <url>` have no stamp (shadcn drops it), so they are treated as yours. A file that exists but cannot be read stops the command; only a missing file is created. An unedited file is updated through a temp file and a rename (a hard link keeps its old content), and a file that is a symlink is never updated. `tablewright.json` is created only if nothing is at that path, a symlink included.
- **Dependencies.** Before copying, a package your `package.json` lists outside the version the item needs (TanStack Table v8 against v9) stops the command with the version to upgrade to. Nothing is replaced for you. Package names, versions and shadcn component names from a registry are validated (npm name rules, a semver version or range, never a file, URL or `.tgz`; `[a-z0-9-]`) before they reach a child process, and `--` ends the options before them (not for yarn).
- **Installs.** npm packages that `package.json` does not list yet go through the manager of the nearest lockfile (`bun add`, `pnpm add`, `yarn add`, `npm install`). shadcn components missing in your `ui` folder go through `shadcn add <names> --yes`. `--no-install` only prints them.

**Trust.** A custom `--registry` is trusted like any code you install: its files become your source code and its npm packages are installed with their lifecycle scripts. Use only a registry you trust.

`TABLEWRIGHT_SHADCN` replaces the shadcn command (for tests and offline use): words split on spaces, for example `node /path/to/shadcn/dist/index.js`, or a JSON array when a path has spaces, for example `["node", "/my tools/shadcn/dist/index.js"]`.

On Windows, commands run through `cmd.exe /d /s /c` with every argument quoted, because `npm`, `npx` and `pnpm` are `.cmd` files. This is unit-tested but not run on a real Windows machine here.

## Layout

| Folder | Feature |
|---|---|
| `src/project/` | framework and package manager detection, `tablewright.json`, running commands |
| `src/shadcn/` | `shadcn info` (base, aliases), `shadcn add` |
| `src/registry/` | reading the registry, resolving item dependencies |
| `src/install/` | writing files with stamps, installing packages |
| `src/commands/` | `init`, `add`, `list` |
| `src/e2e/` | end-to-end test, run by `bun run e2e` |

Tests: `bun run test` (unit, against a freshly built registry and a real `shadcn info`) and `bun run e2e`.
