# clipboard

Copy and paste for the Data Grid: rows to tab-separated text and back, in the format Excel and Google Sheets use. Pure, no DOM.

## Public API

- `toTSV(values)`: `unknown[][]` to text (`tsv.ts`)
- `fromTSV(text)`: text to `string[][]` (`tsv.ts`)
- `placePaste(target, block, bounds)`: `{ writes, range } | null`, where a pasted block lands (`paste.ts`)
- `CellWrite`: `{ row, col, value }`

`toTSV`:

- Tab between cells, `\n` after every row (Excel does the same; it also keeps a last empty row from being lost).
- A cell with a tab, newline or `"` is wrapped in `"` and its inner quotes are doubled.
- `null` and `undefined` are empty, `Date`s are ISO strings (an invalid `Date` is empty), everything else is `String(value)`.

`fromTSV`:

- Accepts `\n` and `\r\n`, quoted cells with `""` for a quote, and drops one trailing newline.
- A `"` only opens a quoted cell at the start of a cell, and only when a closing `"` ends the cell (a tab, newline or the end follows it). Otherwise the quotes are plain text, so `"abc` pastes as `"abc`.
- Rows keep their own length (no padding). Empty text gives `[[""]]`, one empty cell.
- Everything is a string: parsing numbers and dates is up to the column.
- 1,000 x 10 parses in a few milliseconds (budget: 200 ms).

`placePaste`: `target` is the top-left cell. Cells that fall outside `bounds` are cut off. `writes` has one entry per pasted cell that fits (a short row writes only the cells it has). `range` is the area they cover, to select after the paste. `null` when nothing fits or the target row or column is negative.

## Example

```ts
import { fromTSV, toTSV } from "./clipboard/tsv";
import { placePaste } from "./clipboard/paste";

// copy
await navigator.clipboard.writeText(toTSV([["Ada", 36], ["Grace", null]]));

// paste into the grid at the active cell
const text = await navigator.clipboard.readText();
if (!text) return; // nothing to paste (an image, or an empty clipboard); a copied blank cell is "\n"
const placed = placePaste(active, fromTSV(text), { rows, cols });
if (placed) for (const { row, col, value } of placed.writes) setCell(row, col, value);
```
