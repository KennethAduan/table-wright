function cellText(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  return String(value);
}

const needsQuotes = /[\t\r\n"]/;

/**
 * Rows to clipboard text, the way Excel and Google Sheets write it: tab between cells,
 * `\n` after each row, cells with a tab, newline or `"` quoted with inner quotes doubled.
 * `null` and `undefined` become empty, `Date`s become ISO strings (invalid ones, empty).
 */
export function toTSV(values: unknown[][]): string {
  return values
    .map((row) =>
      row
        .map((v) => {
          const text = cellText(v);
          return needsQuotes.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
        })
        .join("\t") + "\n",
    )
    .join("");
}

/**
 * Index of the quote that closes a quoted cell opened at `start`, or -1 when the cell is not
 * validly quoted (no closing quote, or one followed by something other than a tab, newline or the end).
 * Then the opening `"` is plain text, so a value like `"abc` survives a paste.
 */
function closingQuote(src: string, start: number): number {
  for (let i = start + 1; i < src.length; i++) {
    if (src[i] !== '"') continue;
    if (src[i + 1] === '"') { i++; continue; }
    const next = src[i + 1];
    const ends = next === undefined || next === "\t" || next === "\n" || (next === "\r" && src[i + 2] === "\n");
    return ends ? i : -1;
  }
  return -1;
}

/**
 * Clipboard text to rows of strings. Accepts `\n` and `\r\n`, quoted cells (`""` is a quote)
 * and drops one trailing newline. A cell is quoted only when its closing quote ends the cell;
 * otherwise its quotes are plain text. Rows keep their own length; empty text is one empty cell.
 */
export function fromTSV(text: string): string[][] {
  const src = text.endsWith("\r\n") ? text.slice(0, -2) : text.endsWith("\n") ? text.slice(0, -1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let close = -1; // index of the closing quote while inside a quoted cell
  let atStart = true; // at the first character of a cell: only there does `"` open a quoted cell
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (close !== -1) {
      if (i === close) close = -1;
      else if (c === '"') { field += '"'; i++; } // a doubled quote
      else field += c;
    } else if (c === '"' && atStart && (close = closingQuote(src, i)) !== -1) {
      atStart = false;
    } else if (c === "\t") {
      row.push(field);
      field = "";
      atStart = true;
    } else if (c === "\n" || (c === "\r" && src[i + 1] === "\n")) {
      if (c === "\r") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      atStart = true;
    } else {
      field += c;
      atStart = false;
    }
  }
  row.push(field);
  rows.push(row);
  return rows;
}
