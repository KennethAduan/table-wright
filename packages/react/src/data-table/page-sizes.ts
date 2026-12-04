import { MAX_PER_PAGE } from "@tablewright/core";

/** Page size choices: deduped, whole numbers in 1..MAX_PER_PAGE (`parse` caps larger sizes, so they would render a smaller page), ascending. */
export function pageSizeChoices(options: number[], current: number) {
  return [...new Set([...options, current])]
    .filter((size) => Number.isInteger(size) && size >= 1 && size <= MAX_PER_PAGE)
    .sort((a, b) => a - b);
}
