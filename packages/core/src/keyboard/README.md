# keyboard

Key presses to Data Grid actions, and a reducer for the navigation state (WAI-ARIA grid pattern, spec §13). Pure, no DOM.

## Public API

- `GridKeyAction`, `GridMode` (`"navigate" | "edit"`), `GridKeyEvent`, `NavState` (`types.ts`)
- `resolveKey(e, mode)`: action or `null`. `null` means "not ours": let the key through (`resolve-key.ts`)
- `commitMove(e)`: the move to make after a commit (`resolve-key.ts`)
- `reduceNavigation(state, action, bounds, pageSize = 10)`: next `NavState` (`reduce-navigation.ts`)
- `navStateAt(cell)`: a state with one cell active and selected (`reduce-navigation.ts`)
- `DEFAULT_PAGE_SIZE` = 10

## Keys

Ctrl and Meta are the same modifier (Mac sends Meta). While an IME is composing (`isComposing`), every key returns `null`: Enter then confirms the IME candidate, not the edit.

| Mode | Key | Action |
|---|---|---|
| navigate | Arrows | `move*`: move, collapse the range |
| navigate | Shift+Arrows | `extend*`: move `range.focus`, anchor on `active` |
| navigate | Home / End | `home` / `end`: first / last column of the row |
| navigate | Ctrl+Home / Ctrl+End | `ctrlHome` / `ctrlEnd`: first / last cell of the grid |
| navigate | PageUp / PageDown | `pageUp` / `pageDown`: move `pageSize` rows |
| navigate | Enter, F2 | `startEdit` |
| navigate | Ctrl+A | `selectAll` |
| edit | Enter, Tab, Shift+Tab | `commitEdit` |
| edit | Escape | `cancelEdit` |

Every other key (or any other Ctrl/Shift combination) returns `null`. Tab does nothing in navigate mode, so focus leaves the grid.

## State

`NavState = { active, range }`. `active` is the focused cell (roving tabindex, the cell that gets edited). A move puts `active`, `range.anchor` and `range.focus` on the same cell. Shift+arrows move only `range.focus` (scroll that one into view); `active` stays on the anchor, like Excel. A plain arrow after extending moves from `active`. After Select All the anchor is a corner, so the next Shift+arrow starts a new range from `active`: the range always contains `active`.

`reduceNavigation` clamps everything to `bounds`, and repairs stale cells (rows removed) before it steps. An empty grid (`rows` or `cols` is 0) returns the same state. The edit actions (`startEdit`, `commitEdit`, `cancelEdit`) also return it unchanged: the `editing` feature handles them.

## Tab and Enter move after a commit

`resolveKey` only says `commitEdit`. The caller commits, then asks `commitMove(e)` for the move and feeds it to `reduceNavigation`:

- Tab: `nextCell`, right, or the first cell of the next row at the end of a row.
- Shift+Tab: `prevCell`, left, or the last cell of the previous row.
- Enter / Shift+Enter: `moveDown` / `moveUp`.

On the last cell (Tab) or the first cell (Shift+Tab) of the grid it stays put.

## Example

```ts
import { commitMove, resolveKey } from "./keyboard/resolve-key";
import { navStateAt, reduceNavigation } from "./keyboard/reduce-navigation";

const bounds = { rows: 100, cols: 6 };
let nav = navStateAt({ row: 0, col: 0 });

function onKeyDown(e: KeyboardEvent, mode: "navigate" | "edit") {
  const action = resolveKey(e, mode);
  if (!action) return;
  e.preventDefault();
  if (action === "commitEdit") {
    commit(); // write the draft
    nav = reduceNavigation(nav, commitMove(e), bounds);
  } else {
    nav = reduceNavigation(nav, action, bounds, visibleRowCount);
  }
}
```
