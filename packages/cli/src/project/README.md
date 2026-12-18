# project

What the CLI needs to know about the user's project, and how it runs commands.

## Public API

- `CliError`: an error whose message is printed without a stack trace.
- `detectFramework(pkg)`: `"react"` for React or Next.js; throws "not supported yet" for Vue, Svelte, Solid and Angular.
- `nuqsAdapterStep({ pkg, has, isFile, nextConfig?, indexHtml?, installedReactRouter? })`: the nuqs adapter step, a pure function. `has(path)` says whether a path exists in the project, `isFile(path)` whether it is a regular file, `nextConfig` is the text of `next.config.*`, `indexHtml` of `index.html`, `installedReactRouter` the version in `node_modules/react-router`. Returns `{ file, importPath, snippet, note? }`, or `undefined` when the CLI is not certain; `add` then links the docs. A step always names a file that exists; the CLI never invents one, and it needs exactly one root file (`.tsx`, `.jsx`, `.ts` or `.js`) that is a regular file. Next.js is checked first and wins over the other dependencies. The setups, with the file and the nuqs import path (https://nuqs.dev/docs/adapters):
  - Next.js App Router: `app/layout` (or `src/app/layout`), `nuqs/adapters/next/app`, only when there is no `pages/` folder at all and the config is plain (no `pageExtensions`, nothing imported, required or spread in besides the `next` types). The root `app/` wins over `src/app/`, as in Next.js.
  - Next.js Pages Router: `pages/_app`, `nuqs/adapters/next/pages`, only when there is no `app/` folder, same config rule.
  - Vite + React: the file named by the one `<script type="module" src>` in `index.html` (an existing file under `src/`), `nuqs/adapters/react`; needs `vite` and `react` in `package.json` and none of wouter, `@reach/router`, `@tanstack/react-location`, navigo (a Vite-based framework such as TanStack Start has no `index.html`).
  - TanStack Router and TanStack Start: `src/routes/__root`, `nuqs/adapters/tanstack-router`. The `note` tells the user to give `createRouter` `parseSearch`/`stringifySearch` that keep strings (TanStack's JSON parsing breaks the `filters` value). The snippet wraps `<Outlet />` for Router and `{children}` in the shell's `<body>` for Start. Code-based routes have no `__root` file and link the docs.
  - React Router framework mode (`@react-router/dev`): `app/root`, `nuqs/adapters/react-router/v7` or `v8` from the installed `react-router` version, else from a declared range that stays inside one major; `@react-router/dev` must be on the same major. A range over several majors (`^7 || ^8`), a conflict, a range nobody can read (`latest`), v6 and library or data mode link the docs.
  - Everything else links the docs: two routers in one app, Remix, a `pages/` folder next to `app/`, two root files, a folder named like a root file, and any other setup.
- `nuqsAdapterNotice(cwd)`: the text `add` prints. It says to add the adapter if the app is not wrapped yet; it does not read the root file to check, so a quoted or misplaced `<NuqsAdapter>` can never hide the step.
- `detectPackageManager(cwd)`: the lockfile closest to `cwd` (walking up, for monorepos) decides; `npm` when none is found. `installCommand(manager, packages)`.
- `readConfig(cwd)` / `writeConfig(cwd, config)`: `tablewright.json` (`framework`, `base`, `paths.core`, `paths.components`, `aliases.core`, `registry`).
- `assertPackageSpec(spec)` / `assertComponentName(name)`: what may reach a child process: `name@version` with a valid npm name and a semver version or range (`semver.validRange`; no URL, `file:`, git spec, tag, `.tgz` or leading `-`), and `[a-z0-9][a-z0-9-]*`. `installCommand` puts `--` before the packages (not for yarn).
- `run(command, { cwd, capture })`: spawns a command. Tests pass their own `Run`. `spawnArgs(command, platform)` builds what `spawn` gets: on `win32` a `cmd.exe /d /s /c` line with every argument quoted (`.cmd` shims cannot be spawned directly), and an error for `"`, `%`, `!` and line breaks.

```ts
const manager = await detectPackageManager(cwd); // "bun"
await run(installCommand(manager, ["nuqs@2.10.3"]), { cwd });
```
