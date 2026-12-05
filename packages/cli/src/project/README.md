# project

What the CLI needs to know about the user's project, and how it runs commands.

## Public API

- `CliError`: an error whose message is printed without a stack trace.
- `detectFramework(pkg)`: `"react"` for React or Next.js; throws "not supported yet" for Vue, Svelte, Solid and Angular.
- `detectPackageManager(cwd)`: the lockfile closest to `cwd` (walking up, for monorepos) decides; `npm` when none is found. `installCommand(manager, packages)`.
- `readConfig(cwd)` / `writeConfig(cwd, config)`: `tablewright.json` (`framework`, `base`, `paths.core`, `paths.components`, `aliases.core`, `registry`).
- `assertPackageSpec(spec)` / `assertComponentName(name)`: what may reach a child process: `name@version` with a valid npm name and a semver version or range (`semver.validRange`; no URL, `file:`, git spec, tag, `.tgz` or leading `-`), and `[a-z0-9][a-z0-9-]*`. `installCommand` puts `--` before the packages (not for yarn).
- `run(command, { cwd, capture })`: spawns a command. Tests pass their own `Run`. `spawnArgs(command, platform)` builds what `spawn` gets: on `win32` a `cmd.exe /d /s /c` line with every argument quoted (`.cmd` shims cannot be spawned directly), and an error for `"`, `%`, `!` and line breaks.

```ts
const manager = await detectPackageManager(cwd); // "bun"
await run(installCommand(manager, ["nuqs@2.10.3"]), { cwd });
```
