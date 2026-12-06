# selection

Cell addresses and rectangular ranges for the Data Grid. Pure functions, no DOM.

## Public API

- `CellAddress`: `{ row, col }`, zero-based (`types.ts`)
- `CellRange`: `{ anchor, focus }`. The anchor is where the selection started; the focus is the end that moves (`types.ts`)
- `GridBounds`: `{ rows, cols }`, either can be 0 (`types.ts`)
- `normalizeRange(range)`: inclusive `{ top, left, bottom, right }`, whichever corner the anchor is (`range.ts`)
- `isCellInRange(range, cell)` (`range.ts`)
- `clampAddress(addr, bounds)`: nearest cell inside the grid, per axis; an axis of length 0 clamps to 0 (`{ rows: 3, cols: 0 }` turns `(5, 5)` into `(2, 0)`) (`range.ts`)
- `selectAllRange(bounds)`: range over the whole grid, `null` when the grid is empty (`range.ts`)

## Example

```ts
import { clampAddress, isCellInRange, normalizeRange } from "./selection/range";

const range = { anchor: { row: 4, col: 2 }, focus: { row: 1, col: 0 } };
normalizeRange(range); // { top: 1, left: 0, bottom: 4, right: 2 }
isCellInRange(range, { row: 2, col: 1 }); // true
clampAddress({ row: 99, col: -1 }, { rows: 10, cols: 5 }); // { row: 9, col: 0 }
```
