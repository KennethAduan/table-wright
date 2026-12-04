# sorting

Multi-column sort helpers for client mode and header clicks.

## Public API

- `SortItem`: `{ id, desc }` (`types.ts`)
- `cycleSort(sort, id, multi?)`: header click, none → asc → desc → none. Without `multi` other columns are dropped; with it (shift-click) they stay (`cycle-sort.ts`)
- `compareRows(sort, getValue)`: comparator, nulls last in both directions (`compare-rows.ts`)
- `sortRows(rows, sort, getValue)`: sorted copy, stable (`compare-rows.ts`)

Mixed types form a total order: type rank first (numbers < strings < booleans < `Date`s), then within the type. Strings use `localeCompare`; `Date`s compare by time; booleans sort `false` first. `null`, `undefined`, `NaN` and invalid `Date`s always go last. Equal values (including equal infinities) tie and fall through to the next sort key.

## Example

```ts
import { cycleSort } from "./sorting/cycle-sort";
import { sortRows } from "./sorting/compare-rows";

const sort = cycleSort([], "title"); // [{ id: "title", desc: false }]
const sorted = sortRows(rows, sort, (row, col) => row[col]);
```
