# registry

Reads items from a Tablewright registry.

## Public API

- `fetchJson(registry, path, cwd)`: `<registry>/<path>` from an https URL, a `file://` URL or a folder. Plain http only for `localhost`, `127.0.0.1` and `[::1]`; redirects are followed by hand (at most 5) and every hop is checked.
- `resolveItems(names, { registry, base, cwd })`: fetches `react/<base>/<name>.json` for each name and everything it depends on, dependencies first. Returns `{ items, components, packages }`: the items, the shadcn component names and the npm packages (`name@version`).

Dependencies between items are `<registry-url>/...` URLs (`CANONICAL_REGISTRY_URL`); `resolveItems` reads them from the registry it was given, so a local folder or server works. Item names are limited to `[a-z0-9-]`. Every npm package (`name@version`) and shadcn component name an item lists is validated before it is returned, so none reaches a package manager or `shadcn add` as an option, URL, `file:` or git spec.

```ts
const { items, components, packages } = await resolveItems(["data-table"], { registry, base: "base", cwd });
```
