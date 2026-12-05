/** `from "x"`, `import "x"` and `import("x")`. The look-behind skips string contents such as `"from"`. */
const SPECIFIER = /(?<![\w."'])(from\s+|import\s+|import\s*\(\s*)(["'])([^"'\n]+)\2/g;

/** Applies `map` to every module specifier of `from "x"`, `import "x"` and `import("x")`. */
export function mapSpecifiers(source: string, map: (specifier: string) => string) {
  return source.replace(
    SPECIFIER,
    (_match, lead: string, quote: string, specifier: string) => `${lead}${quote}${map(specifier)}${quote}`,
  );
}

/** Every module specifier in `source`. */
export function listSpecifiers(source: string) {
  const found: string[] = [];
  mapSpecifiers(source, (specifier) => (found.push(specifier), specifier));
  return found;
}
