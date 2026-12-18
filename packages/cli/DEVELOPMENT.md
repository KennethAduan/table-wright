# tablewright (CLI): reference and release

The full reference for the CLI (spec §11). `README.md` is the short page npm shows.

```sh
tablewright init                 # detect the project, write tablewright.json, copy the core
tablewright add data-table       # copy an item and install what it needs
tablewright list                 # items and the versions you have
tablewright diff                 # what changed upstream since the versions you copied
tablewright update               # apply it, without touching what you edited
```

Options: `--registry <url|folder>` (also on `init`; default: the registry URL baked in when the CLI was built (see Release checklist), or `registry` in `tablewright.json`), `--base base|radix|aria` (`init`), `--force` (`init`), `--no-install` (`add`, `update`), `--dry-run` (`update`), `--json` (`diff`), `--cwd <dir>` (relative paths are resolved first, so the lockfile search starts in the right folder). An option on a command it is not for (`add --dry-run`) stops with an error before anything is written.

## Release checklist

The registry URL lives in one place: `CANONICAL_REGISTRY_URL` in `packages/registry/src/canonical.ts`, which reads `TABLEWRIGHT_REGISTRY_URL` and falls back to `https://table-wright.vercel.app/r`. The registry build writes it into item dependencies, and the CLI build bakes it in as its default registry.

1. Deploy the docs site (Vercel) with `TABLEWRIGHT_REGISTRY_URL=https://<project>.vercel.app/r` in its environment: the docs build runs the registry build first. Or change the fallback in `canonical.ts`.
2. In this repo, with the same variable set, run `bun run registry:build` and `bun run build`.
3. Run `bun run smoke` in `packages/cli`: it packs the tarball, installs it in a temp Next project per base and runs every command against the local registry (no network except what `shadcn` needs).
4. Check the live registry: `npx shadcn@latest add <url>/react/base/data-table.json` in a shadcn project.
5. `cd packages/cli && npm publish --no-workspaces` (the `tablewright` name must be free: `npm view tablewright`). Without `--no-workspaces` npm reads the root `devEngines` (bun) and stops with `EBADDEVENGINES`; `bun publish` also works.

## Local use

```sh
bun run registry:build                        # writes apps/docs/public/r
(cd packages/cli && bun run build)           # writes packages/cli/dist/index.js
TW_CLI="$PWD/packages/cli/dist/index.js"     # absolute, so it still works after `cd`
TW_REGISTRY="$PWD/apps/docs/public/r"
cd your-next-app
node "$TW_CLI" init --registry "$TW_REGISTRY"
node "$TW_CLI" add data-table
```

`init` saves the `--registry` you give it in `tablewright.json`, after the core is installed: a failed `init` leaves no config, and running it again starts over. `--registry` takes an https URL (plain http only for `localhost`, `127.0.0.1` and `[::1]`, also across redirects), a `file://` URL or a folder. Dependencies between items are written as `<registry-url>/...` URLs in the registry and are read from the registry you pass instead.

## What it does

- **Framework.** `package.json` decides. `react` or `next` gives `react` (Vite, TanStack and React Router apps all have `react`). Vue, Svelte, Solid and Angular print "not supported yet".
- **Base.** It runs `shadcn info --json` (through your package runner: `bunx --bun`, `pnpm dlx`, `yarn dlx` or `npx`, `shadcn@latest`) and reads `config.base`. shadcn loads and normalises `components.json` itself, so legacy styles such as `new-york` and `default` come back as `radix`. The CLI never prefix-matches `style`. `--base` must equal that base: `init` stops when it differs, unless you pass `--force`, which prints a warning that the primitives will be mixed. `add` checks the saved base against shadcn's again before it copies anything, when it will install shadcn components.
- **Paths.** `init` puts the core in `<shadcn lib>/tablewright` and the components in `<shadcn components>/tablewright` (`src/lib/tablewright` and `src/components/tablewright` in a `src/` project) and stores the import alias of the core in `tablewright.json` (`aliases.core`). The alias is shadcn's `aliases.lib` plus `/tablewright`, checked with your project's own TypeScript (`typescript` 5 or 6 in `node_modules`) and `tsconfig.json`, so exact paths beat wildcards as in the compiler; without them the check is skipped with a note. The registry's `@lib/` and `@components/` targets are resolved to these folders, and a target that would leave them (`..`, an absolute path, a symlink out of the folder) is refused before anything is written.
- **Imports.** The registry uses shadcn's default names. `add` rewrites `@/components/ui/<x>` to your `aliases.ui`, `@/lib/utils` to your `aliases.utils` and `@/lib/tablewright` to `aliases.core`.
- **Edited files.** Each file gets a stamp (`// tablewright: <path>@<version> (sha:<hash>)`) of the body as written. A file whose body no longer matches its stamp, or that has no stamp, is skipped with a message (`update` writes a merge proposal instead: see below). A stamped, unedited file is replaced when the registry has newer content. CRLF line endings and a BOM are ignored when the hash is checked; any other rewrite counts as an edit, so a formatter that changes a copied file makes it "edited". Files from a plain `shadcn add <url>` have no stamp (shadcn drops it), so they are treated as yours. A file that exists but cannot be read stops the command; only a missing file is created. An unedited file is updated through a temp file and a rename (a hard link keeps its old content), and a file that is a symlink is never updated. `tablewright.json` is created only if nothing is at that path, a symlink included.
- **Dependencies.** Before copying, a package your `package.json` lists outside the version the item needs (TanStack Table v8 against v9) stops the command with the version to upgrade to. Nothing is replaced for you. Package names, versions and shadcn component names from a registry are validated (npm name rules, a semver version or range, never a file, URL or `.tgz`; `[a-z0-9-]`) before they reach a child process, and `--` ends the options before them (not for yarn).
- **Installs.** npm packages that `package.json` does not list yet go through the manager of the nearest lockfile (`bun add`, `pnpm add`, `yarn add`, `npm install`). shadcn components missing in your `ui` folder go through `shadcn add <names> --yes`. `--no-install` only prints them.

## diff and update

`tablewright diff [item...]` and `tablewright update [item...]` take item names, or check every item that has a file in your project or a saved original (the dependencies of a named item come with it). A named item must be installed: `add` is for new ones.

Every file is in one state:

| State | Meaning | `update` |
|---|---|---|
| `unchanged` | your file has the upstream body | nothing |
| `upstream-changed` | you did not edit it, upstream differs | replaces it and writes a new stamp |
| `restamp` | you edited it into exactly the upstream body, so only the stamp is old | rewrites the stamp; not an update for `diff` |
| `user-edited` | you edited it (or it has no stamp), upstream is what it came from | leaves it |
| `conflict` | you edited it and upstream changed since | leaves it, writes `<file>.tablewright-merge` |
| `new` | a file of the item you never had | copies it |
| `missing` | you deleted it | reports it, does not restore it (`tablewright add <item>` does) |
| `removed` | upstream no longer ships a file you still have | reports it, never deletes it |

- **Decisions.** A stamp that names another registry file does not make a file ours: it counts as yours and is never replaced. Two items may not write the same target (planning stops, naming both). A file without a stamp is compared with its saved original, when there is one, so removing the stamp does not hide an upstream change (`conflict`, whole-file when nothing is saved). The stamp keeps the hash of the upstream body a file came from, so a stamped file tells by itself whether upstream moved on (`conflict`) or not (`user-edited`), and an unedited file is compared body to body. A new release that leaves a file's body alone does not touch it: its stamp keeps the older version (`list` shows both versions then).
- **`diff`** prints the stamp version change and a unified diff (`diff` package, pinned: pure JavaScript, same output everywhere, no `git` needed) from what you copied to upstream, for `upstream-changed`, `conflict` and `new` files. Exit code **0** nothing to update, **1** `update` has something to do (`upstream-changed`, `conflict`, `new`, or an npm package or shadcn component to install; `user-edited`, `restamp`, `missing` and `removed` alone are 0), **2** an error, a bad option included (`diff --bogus`). `--json` prints `{ "files": [{ "item", "path", "state", "installed", "upstream" }], "dependencies": { "packages": [], "components": [] }, "updates": boolean }` (`unchanged` files are left out; `installed` and `upstream` are versions or `null`). `update` exits 0, or 1 on an error like every other command.
- **The saved original.** Every file `init`, `add` and `update` write is also saved, as written, in `.tablewright/base.json` (by item, target and the stamp hash of the file, keys sorted). It is the base of the three-way merge, picked by your file's stamp hash, and a proposal's upstream file is saved too, so the file you adopt it as still has its base for the next release. The whole file is checked before anything is written: a file that is not a JSON object is ignored with a warning, and so is an entry whose target leaves the install folders or whose body no longer matches its hash (no saved original: a whole-file `conflict`, never a silent loss of your edit). An entry whose file is gone upstream and in your project is pruned. A run that finds the file changed since it read it stops instead of overwriting the newer state. It is the base of the three-way merge, it works offline, and it also tells `missing` from `new`. **Commit it** with your code. It is not fetched from versioned registry paths on purpose: a registry build only knows its own version, so old versions could not be served again without keeping every release, and a merge would need the network. Files copied before `diff`/`update` existed have no saved original: a `conflict` then becomes one conflict block for the whole file, and `missing` shows as `new`.
- **The merge.** `<file>.tablewright-merge` (next to the file, so your editor and `git` see it) is a line-by-line three-way merge (`node-diff3`, pinned) of your file, the saved original and the new upstream file: a change on one side is taken, the same change on both sides once, and different changes to the same lines become `<<<<<<< yours` / `=======` / `>>>>>>> upstream` blocks (the message says how many). Your file is never touched. Check it, fix any markers, and move it over your file; its stamp already names the new version and the upstream hash, so it counts as edited and the next `update` merges against it. A name that is taken (a proposal you are resolving) is never overwritten: the next one is `<file>.tablewright-merge.1`, then `.2`, and the message names it. An update and a proposal keep your file's line endings and BOM. **The two stamp lines on top are Tablewright's:** an edit to them is not kept when the file is updated or merged.
- **`--dry-run`** prints what `update` would write (`would update`, `would write`) and the packages and shadcn components it would install, and writes nothing.
- **Safety.** `update` writes through the same code as `add`: every target of the new release is checked before the first write (a target that escapes, a symlink out of the install folder, `.tablewright` or the merge file leading out of the project are refused and nothing is written), files are replaced through a temp file and a rename, a symlink is never updated, the dependency and base checks run first, and new npm packages and shadcn components go through the same validated paths as `add`.

**Trust.** A custom `--registry` is trusted like any code you install: its files become your source code and its npm packages are installed with their lifecycle scripts. Use only a registry you trust.

`TABLEWRIGHT_SHADCN` replaces the shadcn command (for tests and offline use): words split on spaces, for example `node /path/to/shadcn/dist/index.js`, or a JSON array when a path has spaces, for example `["node", "/my tools/shadcn/dist/index.js"]`.

On Windows, commands run through `cmd.exe /d /s /c` with every argument quoted, because `npm`, `npx` and `pnpm` are `.cmd` files. This is unit-tested but not run on a real Windows machine here.

## Layout

| Folder | Feature |
|---|---|
| `src/project/` | framework and package manager detection, `tablewright.json`, running commands |
| `src/shadcn/` | `shadcn info` (base, aliases), `shadcn add` |
| `src/registry/` | reading the registry, resolving item dependencies |
| `src/install/` | classifying and writing files with stamps, the saved originals, installing packages |
| `src/merge/` | three-way merge of text |
| `src/commands/` | `init`, `add`, `list`, `diff`, `update` |
| `src/e2e/` | end-to-end test, run by `bun run e2e` |

Tests: `bun run test` (unit, against a freshly built registry and a real `shadcn info`) and `bun run e2e`.
