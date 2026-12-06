# editing

The edit state of a Data Grid cell: a small pure reducer, no side effects. The caller writes the value.

## Public API

- `EditState`: `{ status: "idle" }` or `{ status: "editing", cell, draft, initial }` (`reduce-edit.ts`)
- `EditAction`: `start` (`cell`, `value`, optional `seed`), `change` (`draft`), `commit`, `cancel` (`reduce-edit.ts`)
- `reduceEdit(state, action)`: next state (`reduce-edit.ts`)
- `pendingCommit(state)`: `{ cell, value }` that a commit would write, `null` when idle (`reduce-edit.ts`)
- `IDLE`: the idle state

Rules:

- `start` with `seed` (the typed character) sets the draft to the seed, so it replaces the value; without it the draft is the value. `initial` is always the value before the edit. A `seed` of `""` clears the cell (Delete / Backspace).
- `start` while editing is ignored: commit or cancel first.
- `change` while idle is ignored.
- `commit` and `cancel` both go back to idle. `cancel` drops the draft; the cell keeps `initial`.

## Example

```ts
import { IDLE, pendingCommit, reduceEdit } from "./editing/reduce-edit";

let edit = reduceEdit(IDLE, { type: "start", cell: { row: 0, col: 1 }, value: "Ada", seed: "G" });
edit = reduceEdit(edit, { type: "change", draft: "Grace" });

const commit = pendingCommit(edit); // { cell: { row: 0, col: 1 }, value: "Grace" }
edit = reduceEdit(edit, { type: "commit" });
if (commit) writeCell(commit.cell, commit.value);
```
