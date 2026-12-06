import type { KeyboardEvent } from "react";
import type { CellEditor } from "./use-data-grid";

/** An IME owns the key: it is composing, or (Safari, `Process`) it reports keyCode 229. */
export function isImeKey(e: Pick<KeyboardEvent, "key" | "nativeEvent">): boolean {
  return e.nativeEvent.isComposing || e.key === "Process" || e.nativeEvent.keyCode === 229;
}

/** A draft is always the string an editor shows: the typed seed, the input value or the chosen option. */
export function toDraft(editor: Exclude<CellEditor, "checkbox">, value: unknown): string {
  if (value == null) return "";
  if (editor === "date") {
    if (!(value instanceof Date)) return String(value).slice(0, 10);
    if (Number.isNaN(value.getTime())) return "";
    // The date input shows the local calendar day, so read the local parts.
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  return Object.is(value, -0) ? "-0" : String(value); // String(-0) is "0": keep the sign visible
}

/**
 * The value a draft commits, or `ok: false` when the draft is not a valid value (it stays in the editor).
 * A select draft is an option `value` kept verbatim; `""` means no selection (so no option can have `""`).
 */
export function parseDraft(
  editor: Exclude<CellEditor, "checkbox">,
  draft: string,
): { ok: true; value: unknown } | { ok: false } {
  if (editor === "text") return { ok: true, value: draft };
  if (editor === "select") return { ok: true, value: draft === "" ? null : draft };
  const text = draft.trim();
  if (text === "") return { ok: true, value: null };
  if (editor !== "number") return { ok: true, value: text };
  const n = Number(text);
  return Number.isFinite(n) ? { ok: true, value: n } : { ok: false };
}

/**
 * What a key does to a cell in navigate mode, besides Enter and F2: `false` = nothing,
 * else start editing with this seed (`undefined` = the current value; a checkbox toggles).
 */
export function startKey(
  e: { key: string; ctrlKey: boolean; metaKey: boolean },
  editor: CellEditor,
): string | undefined | false {
  if (e.ctrlKey || e.metaKey) return false;
  if (e.key === "Delete" || e.key === "Backspace") return "";
  if (e.key === " " && editor === "checkbox") return undefined;
  return e.key.length === 1 && (editor === "text" || editor === "number") ? e.key : false;
}
