import type { ColumnOption } from "@tablewright/core";
import type { KeyboardEvent } from "react";
import type { CellEditor, DataGridColumnMeta } from "./use-data-grid";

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
    return `${String(value.getFullYear()).padStart(4, "0")}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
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

/**
 * The text a cell copies. The column's own `toText` wins; else what its editor shows, except that a select
 * shows its option `label` (paste takes labels too, so it is copied only when it parses back to the same option) and a checkbox is `TRUE` / `FALSE`, like a spreadsheet.
 */
export function toText(meta: DataGridColumnMeta | undefined, value: unknown, row: unknown): unknown {
  if (meta?.toText) return meta.toText(value, row);
  const editor = meta?.editor;
  if (editor === "checkbox") return value ? "TRUE" : "FALSE";
  if (editor === "select") {
    const option = meta?.options?.find((o) => o.value === value);
    // The label only when pasting it back gives this option: a label can equal another option's value, or repeat.
    if (option) {
      const back = parseText("select", option.label, meta?.options);
      if (back.ok && back.value === option.value) return option.label;
    }
    return toDraft(editor, value);
  }
  return editor ? toDraft(editor, value) : value;
}

/** A real `yyyy-mm-dd` day (not `2026-02-30`, `2026-13-01` or year `0000`). Never throws. */
function isDay(text: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return false;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day); // `Date.UTC` would read years 0 to 99 as 19xx
  return year > 0 && d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

/**
 * The value pasted text commits, or `ok: false` for text that is no value of the editor (skipped, never written).
 * Empty text is the editor's empty value (what Delete clears to). A checkbox takes TRUE/FALSE/1/0/yes/no in any case;
 * a select takes an option's `value`, else its `label`; a date takes `yyyy-mm-dd`.
 */
export function parseText(
  editor: CellEditor,
  text: string,
  options: readonly ColumnOption[] = [],
): { ok: true; value: unknown } | { ok: false } {
  if (editor === "checkbox") {
    const word = text.trim().toLowerCase();
    if (word === "" || ["false", "0", "no"].includes(word)) return { ok: true, value: false };
    return ["true", "1", "yes"].includes(word) ? { ok: true, value: true } : { ok: false };
  }
  if (editor === "select") {
    if (text === "") return { ok: true, value: null };
    const option = options.find((o) => o.value === text) ?? options.find((o) => o.label === text);
    return option ? { ok: true, value: option.value } : { ok: false };
  }
  if (editor === "date" && text.trim() !== "" && !isDay(text.trim())) return { ok: false };
  return parseDraft(editor, text);
}

/** Committing `next` would change nothing. Compares values, not text: "1.0" is the number 1 already there, and 0 is not -0. */
export function isSameValue(editor: CellEditor, current: unknown, next: unknown): boolean {
  if (editor === "checkbox") return Boolean(current) === next;
  const before = typeof current === "number" ? { ok: true, value: current } : parseDraft(editor, toDraft(editor, current));
  return before.ok && Object.is(before.value, next);
}
