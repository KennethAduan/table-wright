# columns

Column kinds and metadata. Filters read the kind to decide which operators a column supports (`operatorsFor`); UI layers read the rest to render headers and pickers.

## Public API

- `ColumnKind`: `"text" | "number" | "date" | "enum" | "boolean"`
- `ColumnMeta`: `{ kind, label, options?, unit? }`
- `ColumnOption`: `{ label, value, icon? }`

Date columns: `getValue` must return a `Date` (not an ISO string), so filters compare by time and sorting orders by time.

## Example

```ts
import type { ColumnMeta } from "./columns/column-meta";

const status: ColumnMeta = {
  kind: "enum",
  label: "Status",
  options: [{ label: "Open", value: "open" }],
};
```
