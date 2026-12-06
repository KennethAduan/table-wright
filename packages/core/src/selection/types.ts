export interface CellAddress { row: number; col: number }
/** `anchor` is where the selection started, `focus` is the end the user moves. Either can be the top-left. */
export interface CellRange { anchor: CellAddress; focus: CellAddress }
/** Grid size. `rows` and `cols` can be 0 (empty grid). */
export interface GridBounds { rows: number; cols: number }
/** A range as inclusive edges, top-left to bottom-right. */
export interface NormalizedRange { top: number; left: number; bottom: number; right: number }
