import { BASES, type Base } from "@repo/registry/canonical";
import { access } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, posix, relative } from "node:path";
import { CliError, assertComponentName, type PackageManager } from "../project/project";
import type { Run } from "../project/run";

/** The part of `shadcn info --json` the CLI reads. */
export interface ShadcnProject {
  base: Base;
  /** The base shadcn itself reports. Differs from `base` only when `--base` replaced it. */
  reportedBase?: Base;
  aliases: { components: string; utils: string; ui?: string | null; lib?: string | null; hooks?: string | null };
  resolvedPaths: { cwd: string; components: string; lib: string; hooks: string; ui: string };
}

/**
 * `TABLEWRIGHT_SHADCN` replaces the command (for tests and offline use): words split on spaces, for example
 * `node /path/to/shadcn/dist/index.js`, or a JSON array when a path has spaces: `["node", "/my tools/shadcn.js"]`.
 */
export function shadcnCommand(manager: PackageManager) {
  const override = process.env["TABLEWRIGHT_SHADCN"]?.trim();
  if (override?.startsWith("[")) {
    const words: unknown = JSON.parse(override);
    if (!Array.isArray(words) || !words.length || !words.every((word) => typeof word === "string")) {
      throw new CliError("TABLEWRIGHT_SHADCN must be a JSON array of strings, or words split by spaces.");
    }
    return words as string[];
  }
  if (override) return override.split(" ");
  const dlx: Record<PackageManager, string[]> = {
    bun: ["bunx", "--bun"],
    pnpm: ["pnpm", "dlx"],
    yarn: ["yarn", "dlx"],
    npm: ["npx"],
  };
  return [...dlx[manager], "shadcn@latest"];
}

/**
 * Asks shadcn which base the project uses (`shadcn info --json`, `config.base`). shadcn loads and normalises
 * `components.json` itself: `components.json` has no `base` field, and legacy styles such as `new-york` resolve
 * to Radix without a `radix-` prefix, so the CLI never guesses from `style`.
 */
export async function readShadcn(cwd: string, manager: PackageManager, run: Run, baseOverride?: string) {
  const stdout = await run([...shadcnCommand(manager), "info", "--json"], { cwd, capture: true });
  let info: { config?: Partial<ShadcnProject> | null };
  try {
    info = JSON.parse(stdout.slice(stdout.indexOf("{"), stdout.lastIndexOf("}") + 1));
  } catch {
    throw new CliError("Could not read the output of `shadcn info --json`.");
  }
  const { config } = info;
  if (!config?.aliases || !config.resolvedPaths) {
    throw new CliError("components.json not found. Run `npx shadcn@latest init` first, then run this again.");
  }
  const base = baseOverride ?? config.base;
  if (!base) {
    throw new CliError("This shadcn version does not report a base. Update shadcn, or pass --base base|radix|aria.");
  }
  if (!(BASES as readonly string[]).includes(base)) {
    throw new CliError(`The "${base}" base is not supported yet. Tablewright supports base, radix and aria.`);
  }
  return { base, reportedBase: config.base, aliases: config.aliases, resolvedPaths: config.resolvedPaths } as ShadcnProject;
}

/** The part of the TypeScript compiler API the alias check uses. */
interface TypeScript {
  sys: { fileExists(path: string): boolean; directoryExists?(path: string): boolean; readFile(path: string): string | undefined };
  readConfigFile(path: string, read: (path: string) => string | undefined): { config?: unknown };
  parseJsonConfigFileContent(config: unknown, host: TypeScript["sys"], basePath: string): { options: { baseUrl?: string; paths?: unknown } };
  resolveModuleName(specifier: string, containingFile: string, options: object, host: object): { resolvedModule?: { resolvedFileName: string } };
}

/** The `typescript` of the user's project, or `undefined`: not installed, or TypeScript 7+, which has no JavaScript compiler API. */
function projectTypescript(cwd: string) {
  try {
    const ts = createRequire(join(cwd, "package.json"))("typescript") as Partial<TypeScript>;
    return typeof ts.resolveModuleName === "function" ? (ts as TypeScript) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Asks the project's own TypeScript whether `specifier` leads to `dir`, with the project's tsconfig (`extends`,
 * `baseUrl`, `paths`, exact paths before wildcards). The core is not copied yet, so its `index.ts` is
 * pretended to exist. `undefined`: it could not be checked.
 */
function resolvesTo(specifier: string, dir: string, cwd: string) {
  const ts = projectTypescript(cwd);
  if (!ts) return undefined;
  const config = ts.readConfigFile(join(cwd, "tsconfig.json"), ts.sys.readFile).config;
  if (!config) return undefined;
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, cwd);
  // No aliases to follow, so nothing to contradict: shadcn resolved them the same way.
  if (!options.paths && options.baseUrl === undefined) return true;
  const index = join(dir, "index.ts");
  const host = {
    ...ts.sys,
    fileExists: (path: string) => relative(path, index) === "" || ts.sys.fileExists(path),
    // TypeScript skips folders that do not exist, and `dir` and its parents may not exist yet.
    directoryExists: (path: string) => !/^\.\.|^[a-z]:/i.test(relative(path, dir)) || ts.sys.directoryExists?.(path) === true,
  };
  const found = ts.resolveModuleName(specifier, join(cwd, "tablewright-check.ts"), options, host).resolvedModule?.resolvedFileName;
  return found !== undefined && relative(found, index) === "";
}

/**
 * The import specifier of the core folder (`<lib>/tablewright`): shadcn's `aliases.lib` and the folder it
 * resolved for it are a pair, so the alias is that alias plus `/tablewright`, whatever the folder is called.
 * Throws when the tsconfig paths would send that import somewhere else; says so when it could not check.
 */
export async function coreAlias(project: ShadcnProject, log: (message: string) => void = () => {}) {
  const { aliases, resolvedPaths } = project;
  const alias = `${aliases.lib ?? posix.dirname(aliases.utils)}/tablewright`;
  const dir = join(resolvedPaths.lib, "tablewright");
  const resolves = resolvesTo(alias, dir, resolvedPaths.cwd);
  if (resolves === undefined) log(`Note: could not check the import alias ${alias} against your tsconfig paths (that needs a tsconfig.json and the typescript 5 or 6 package in your project).`);
  if (resolves === false) {
    throw new CliError(`The import "${alias}" does not lead to ${dir} in your tsconfig paths. Fix aliases.lib in components.json or the paths in tsconfig.json.`);
  }
  return alias;
}

/** Where `init` puts the files by default: next to the user's shadcn `components` and `lib` folders. */
export function defaultPaths(project: ShadcnProject) {
  const { cwd, components, lib } = project.resolvedPaths;
  return {
    core: relative(cwd, join(lib, "tablewright")),
    components: relative(cwd, join(components, "tablewright")),
  };
}

/** The components that are not in the project's `ui` folder yet. */
export async function missingComponents(names: string[], project: ShadcnProject) {
  const missing: string[] = [];
  for (const name of names) {
    const exists = await Promise.any(["tsx", "jsx"].map((ext) => access(join(project.resolvedPaths.ui, `${name}.${ext}`)))).then(
      () => true,
      () => false,
    );
    if (!exists) missing.push(name);
  }
  return missing;
}

/** Components shadcn would prompt to overwrite are left out: the user's version stays. */
export async function addComponents(names: string[], project: ShadcnProject, manager: PackageManager, run: Run) {
  const missing = await missingComponents(names, project);
  missing.forEach(assertComponentName);
  if (missing.length) await run([...shadcnCommand(manager), "add", "--yes", "--", ...missing], { cwd: project.resolvedPaths.cwd });
  return missing;
}
