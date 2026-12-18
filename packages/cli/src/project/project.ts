import { access, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { validRange } from "semver";

/** An error whose message is meant for the user: printed without a stack trace. */
export class CliError extends Error {}

export interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

/** `undefined` when the file does not exist. */
export async function readJson<T>(path: string): Promise<T | undefined> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch {
    return undefined;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new CliError(`${path} is not valid JSON.`);
  }
}

const OTHER_FRAMEWORKS: [dependency: string, name: string][] = [
  ["vue", "Vue"],
  ["svelte", "Svelte"],
  ["solid-js", "Solid"],
  ["@angular/core", "Angular"],
];

/** React apps only for now (Next.js, Vite, TanStack, React Router). Next.js is React, so both give `"react"`. */
export function detectFramework(pkg: PackageJson): "react" {
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  if (deps["react"] || deps["next"]) return "react";
  const other = OTHER_FRAMEWORKS.find(([dependency]) => dependency in deps);
  throw new CliError(
    other
      ? `${other[1]} is not supported yet. Tablewright supports React apps for now.`
      : "No React found in package.json. Tablewright supports React apps for now.",
  );
}

export type PackageManager = "bun" | "pnpm" | "yarn" | "npm";

const LOCKFILES: [file: string, manager: PackageManager][] = [
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
  ["package-lock.json", "npm"],
];

/** The lockfile closest to `cwd` decides, so an app inside a monorepo finds the root lockfile. */
export async function detectPackageManager(cwd: string): Promise<PackageManager> {
  for (let dir = cwd; ; dir = dirname(dir)) {
    for (const [file, manager] of LOCKFILES) {
      if (await access(join(dir, file)).then(() => true, () => false)) return manager;
    }
    if (dirname(dir) === dir) return "npm";
  }
}

/** `--` ends the options, so a package name can never be read as one. Yarn is left out: its `add` is not checked for `--`. */
export function installCommand(manager: PackageManager, packages: string[]) {
  packages.forEach(assertPackageSpec);
  return [manager, manager === "npm" ? "install" : "add", ...(manager === "yarn" ? [] : ["--"]), ...packages];
}

/** `nuqs@2.10.3` gives `nuqs`, `@tanstack/react-table@9.3.1` gives `@tanstack/react-table`. */
export function packageName(spec: string) {
  const at = spec.indexOf("@", 1);
  return at === -1 ? spec : spec.slice(0, at);
}

/** npm's rules for new names (validate-npm-package-name), plus: no leading `-`, so it can never be an option. */
const NPM_NAME = /^(?:@[a-z0-9~][a-z0-9._~-]*\/)?[a-z0-9~][a-z0-9._~-]*$/;
/** A registry gives `name@version`; both go to a package manager, so only a semver version or range is allowed: never a file, URL, git spec, tag or option. */
export function assertPackageSpec(spec: string) {
  const name = packageName(spec);
  const version = spec.slice(name.length + 1);
  // `1.0.0-x.tgz` is a valid prerelease to semver, but a package manager reads a `.tgz` as a file.
  const isFile = /[/:\\]|\.(?:tgz|tar(?:\.gz)?)$/i.test(version);
  if (name.length > 214 || !NPM_NAME.test(name) || !version || version.length > 100 || isFile || !validRange(version)) {
    throw new CliError(`"${spec}" is not a valid package like name@1.2.3. The registry may be wrong or not safe to use.`);
  }
}

/** A shadcn component name goes to `shadcn add`: letters, digits and `-`, never starting with `-`. */
export function assertComponentName(name: string) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new CliError(`"${name}" is not a shadcn component name. The registry may be wrong or not safe to use.`);
}
