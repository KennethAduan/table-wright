# commands

The commands. Each takes a `Context` (`cwd`, optional `registry`, `log`, `run`) so tests can capture output and commands.

## Public API

- `init({ cwd, base?, force? })`: refuses a `base` that differs from the one shadcn reports unless `force` (then it warns). Needs a `package.json` with React or Next.js and a shadcn `components.json`. Copies the `core` item, then writes `tablewright.json`, so a failed `init` leaves no config and can be run again. Does nothing when `tablewright.json` exists.
- `add({ cwd, items, install? })`: copies the items and what they depend on, then installs npm packages and missing shadcn components. `install: false` prints them instead. When an item needs nuqs (the Data Table), it ends by printing the nuqs adapter step for the project (see `project`); `--dry-run` and `update` do not.
- `list({ cwd })`: every item of your base with `not installed`, `partial` or the installed version, plus ` (edited)` when a file no longer matches its stamp.

- `update({ cwd, items?, dryRun?, install? })`: applies upstream changes to the installed items (or the ones named): replaces unedited files, copies new ones, and for an edited file with upstream changes writes `<file>.tablewright-merge` and leaves the file alone. Reports `missing` and `removed` files, deletes nothing. Same dependency and base checks and the same install path as `add`. `dryRun` writes and installs nothing.
- `diff({ cwd, items?, json? })`: classifies every file (`FileState`, plus `removed`) and prints the stamp change and a unified diff of upstream's changes. Returns `{ files, dependencies: { packages, components }, updates }`; `updates` is true when `update` has something to do, a pending npm package or shadcn component included. Items come from the files in the project and from the saved originals. `restamp` files are listed but are no update. `src/index.ts` turns it into exit code 0 or 1 (2 on an error, a bad `diff` option included).

`test-project.ts` and `test-server.ts` are test helpers: a temp Next project with a shadcn `components.json`, a recording `Run`, a static file server for the registry, and `nextRegistry` (a copy of the built registry with edited items, as the next release).

```ts
await init({ cwd });
await add({ cwd, items: ["data-table"] });
const { updates } = await diff({ cwd });
if (updates) await update({ cwd });
```
