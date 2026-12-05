# commands

The three commands. Each takes a `Context` (`cwd`, optional `registry`, `log`, `run`) so tests can capture output and commands.

## Public API

- `init({ cwd, base?, force? })`: refuses a `base` that differs from the one shadcn reports unless `force` (then it warns). Needs a `package.json` with React or Next.js and a shadcn `components.json`. Copies the `core` item, then writes `tablewright.json`, so a failed `init` leaves no config and can be run again. Does nothing when `tablewright.json` exists.
- `add({ cwd, items, install? })`: copies the items and what they depend on, then installs npm packages and missing shadcn components. `install: false` prints them instead.
- `list({ cwd })`: every item of your base with `not installed`, `partial` or the installed version, plus ` (edited)` when a file no longer matches its stamp.

`test-project.ts` and `test-server.ts` are test helpers: a temp Next project with a shadcn `components.json`, a recording `Run`, a static file server for the registry.

```ts
await init({ cwd });
await add({ cwd, items: ["data-table"] });
```
