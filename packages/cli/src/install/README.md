# install

Writes registry files into the project and installs packages.

## Public API

- `readUserAliases(cwd, config)`: `ui` and `utils` from `components.json`, `core` from `tablewright.json`.
- `writeItems(items, config, aliases, cwd)`: for each file, rewrites `@/components/ui/<x>`, `@/lib/utils` and `@/lib/tablewright` to the user's aliases, adds a stamp of the body as written and writes it under `paths.core` or `paths.components`. Returns `{ path, status }` per file: `wrote`, `updated` (an unedited file with newer content), `unchanged` or `skipped`. A file whose body does not match its stamp, or that has no stamp, is `skipped` and never touched.
- `destination(target, paths)`: where a registry `target` lands: `@lib/tablewright/...` goes under `paths.core`, `@components/tablewright/...` under `paths.components`. The target is normalised first; a target that does not start with one of those, is absolute or climbs out with `..` throws. `writeItems` also checks every target before the first write, and refuses one whose deepest existing folder (or file) is a symlink that leads out of the install folder.
- `readIfExists(path)`: the text, or `undefined` only for a missing file. Any other error (no permission) throws, so an unreadable file is never overwritten. New files are created with `wx`. An unedited file is updated through a temp file in the same folder (`wx`) and a `rename`, after checking again that it is unchanged and not a symlink; a symlink is never updated. Remaining limit: a process that swaps the file between that check and the rename still wins.
- `assertCompatible(specs, cwd, manager)`: throws when a package the project already lists is outside the spec's version (`semver.satisfies`; an exact pin means its major; installed version from node_modules first, then the lowest version of the range in `package.json`). The upgrade command it prints has the version quoted.
- `installPackages(specs, cwd, manager, run)`: installs the packages `package.json` does not list yet; returns them.

```ts
const results = await writeItems(items, config, await readUserAliases(cwd, config), cwd);
```
