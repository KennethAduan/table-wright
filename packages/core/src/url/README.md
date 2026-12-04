# url

Table state to and from URL-safe strings. The core only makes strings; each framework wires them to its router (nuqs in React).

## Public API

- `TableUrlState`: `{ page, perPage, sort, filters }`; `page` is 1-based (`table-url-state.ts`)
- `serialize(state)`: `Record<string, string>`, defaults omitted (page 1, perPage 10, no sort, no rules, join `and`) (`serialize.ts`)
- `parse(params)`: `TableUrlState`. Never throws; invalid values fall back to defaults, invalid sort items and filter rules (including a value that does not fit its operator, see `filters/isValidOperand`) are dropped. Params may be `string | string[] | undefined`: an array uses its first item, non-strings are ignored (`parse.ts`)
- `MAX_PER_PAGE`: `100`, the cap `parse` applies to `perPage` (`table-url-state.ts`)
- `toQuery(state)`: `{ offset, limit, orderBy, where }` for a server (`to-query.ts`)

Format:

```
?page=2&perPage=20&sort=createdAt.desc,title.asc&filters=[{"id":"1","column":"title","operator":"contains","value":"a"}]&join=or
```

Limits:

- `serialize` throws `Sort id cannot be empty`, `Duplicate sort id: <id>` or `Sort id cannot contain a comma: <id>`. Column ids are developer-defined, so each is a programming error. Dots are fine (`user.name.desc`).
- `filters` is the JSON array of rules (not the whole model); `join` is a separate param, `and` (default, omitted) or `or`. No base64url fallback yet (§22 of the spec).
- `parse` clamps `perPage` to `1..MAX_PER_PAGE` (`0` becomes `1`) and falls back to page 1 when `page` or `page * perPage` is not a safe integer.

## Example

```ts
import { parse } from "./url/parse";
import { serialize } from "./url/serialize";
import { toQuery } from "./url/to-query";

const state = parse({ page: "2", sort: "title.asc" });
serialize(state); // { page: "2", sort: "title.asc" }
toQuery(state); // { offset: 10, limit: 10, orderBy: [...], where: {...} }
```
