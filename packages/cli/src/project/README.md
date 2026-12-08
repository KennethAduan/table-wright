# project

What the CLI needs to know about the user's project, and how it runs commands.

## Public API

- `CliError`: an error whose message is printed without a stack trace.
- `detectFramework(pkg)`: `"react"` for React or Next.js; throws "not supported yet" for Vue, Svelte, Solid and Angular.
- `nuqsAdapterStep({ pkg, has, isFile, nextConfig? })`: the nuqs adapter step, a pure function. `has(path)` says whether a path exists in the project, `isFile(path)` whether it is a regular file, `nextConfig` is the text of `next.config.*`. Returns `{ file, importPath, snippet }`, or `undefined` when the CLI is not certain; `add` then links the docs. A step always names a file that exists; the CLI never invents one. It has a specific step only for a Next.js app with one router, a plain config (no `pageExtensions`, and nothing imported, required or spread in besides the `next` types) and exactly one root file that is a regular file:
  - App Router: `nuqs/adapters/next/app` in `app/layout.(tsx|jsx|ts|js)`, only when there is no `pages/` folder at all. The root `app/` wins over `src/app/`, as in Next.js.
  - Pages Router: `nuqs/adapters/next/pages` in `pages/_app`, only when there is no `app/` folder.
  - Everything else links the docs: a `pages/` folder next to `app/` (even API-only), two root files (`layout.js` and `layout.tsx`), custom page extensions, a layout only in route groups, and every non-Next.js app (React Router, TanStack Router, Vite, Remix and the rest).
- `nuqsAdapterNotice(cwd)`: the text `add` prints. It says to add the adapter if the app is not wrapped yet; it does not read the file to check, so a quoted or misplaced `<NuqsAdapter>` can never hide the step.
- `detectPackageManager(cwd)`: the lockfile closest to `cwd` (walking up, for monorepos) decides; `npm` when none is found. `installCommand(manager, packages)`.
- `readConfig(cwd)` / `writeConfig(cwd, config)`: `tablewright.json` (`framework`, `base`, `paths.core`, `paths.components`, `aliases.core`, `registry`).
- `assertPackageSpec(spec)` / `assertComponentName(name)`: what may reach a child process: `name@version` with a valid npm name and a semver version or range (`semver.validRange`; no URL, `file:`, git spec, tag, `.tgz` or leading `-`), and `[a-z0-9][a-z0-9-]*`. `installCommand` puts `--` before the packages (not for yarn).
- `run(command, { cwd, capture })`: spawns a command. Tests pass their own `Run`. `spawnArgs(command, platform)` builds what `spawn` gets: on `win32` a `cmd.exe /d /s /c` line with every argument quoted (`.cmd` shims cannot be spawned directly), and an error for `"`, `%`, `!` and line breaks.

```ts
const manager = await detectPackageManager(cwd); // "bun"
await run(installCommand(manager, ["nuqs@2.10.3"]), { cwd });
```
