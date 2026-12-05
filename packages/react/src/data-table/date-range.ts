import type { FilterRule } from "@tablewright/core";

// Days are plain "YYYY-MM-DD" strings, so the calendar's timezone never leaks into the URL.
// The rule covers whole UTC days: a column that stores local times needs its own conversion.

const pad = (n: number) => String(n).padStart(2, "0");

/** A local calendar date as "YYYY-MM-DD". */
export const toDay = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** "YYYY-MM-DD" as a local `Date` at midnight. */
export const fromDay = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y!, m! - 1, d);
};

/** `between` operand covering the whole days `from` to `to`, inclusive. One day: pass it twice. */
export const dayRange = (from: string, to: string) => [
  `${from}T00:00:00.000Z`,
  `${to}T23:59:59.999Z`,
];

// A full ISO date, or a date with a time (and optional zone): "2026-01-07garbage" is neither.
const ISO = /^(\d{4}-\d{2}-\d{2})(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;
// A real calendar date: "2026-02-31" and "bad" are not.
const isDay = (day: string) => toDay(fromDay(day)) === day;

/** The "YYYY-MM-DD" day of an ISO date or datetime string; `undefined` for anything else (a non-string, "2026-02-31", "2026-01-07garbage"). */
export function dayOf(value: unknown) {
  const day = typeof value === "string" ? ISO.exec(value)?.[1] : undefined;
  return day && isDay(day) ? day : undefined;
}

/** The days of a two-item range written by `dayRange`; `undefined` for any other value, an invalid operand or an end before the start. */
export function dayRangeOf(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const [a, b] = value;
  const from = dayOf(a);
  const to = dayOf(b);
  return from && to && Date.parse(a as string) <= Date.parse(b as string) ? { from, to } : undefined;
}

/** The days of a `between` rule written by `dayRange`; `undefined` for any other rule, or one with an invalid operand or an end before the start. */
export const rangeDays = (rule?: FilterRule) =>
  rule?.operator === "between" ? dayRangeOf(rule.value) : undefined;

/** "Mar 1, 2026" for a "YYYY-MM-DD" day. */
export const formatDay = (day: string) =>
  fromDay(day).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
