import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { intersects, minVersion, validRange } from "semver";
import { readJson, type PackageJson } from "./project";

const DOCS = "https://table-wright.vercel.app/docs/installation#add-the-nuqs-adapter";
const EXTENSIONS = ["tsx", "jsx", "ts", "js"];
const NEXT_CONFIGS = ["next.config.ts", "next.config.mjs", "next.config.js", "next.config.cjs", "next.config.mts"];

export interface AdapterStep {
  /** Where the adapter goes, relative to the project. */
  file: string;
  importPath: string;
  /** The JSX to add, around what is already there. */
  snippet: string;
  /** What else the setup needs, in one paragraph. */
  note?: string;
}

const NEXT_APP = "<body>\n  <NuqsAdapter>{children}</NuqsAdapter>\n</body>";
const NEXT_PAGES = "<NuqsAdapter>\n  <Component {...pageProps} />\n</NuqsAdapter>";

export interface ProjectFacts {
  pkg: PackageJson;
  /** Does this path exist in the project (relative to its folder)? */
  has: (path: string) => boolean;
  /** Is this path a regular file (not a folder)? */
  isFile: (path: string) => boolean;
  /** The text of the project's next.config, if there is one. */
  nextConfig?: string;
  /** The text of the project's `index.html`, if there is one. */
  indexHtml?: string;
  /** The version in `node_modules/react-router/package.json`, if installed. */
  installedReactRouter?: string;
}

const VITE = "<NuqsAdapter>\n  <App />\n</NuqsAdapter>";
const OUTLET = "<NuqsAdapter>\n  <Outlet />\n</NuqsAdapter>";
// Routers the Vite step does not cover: their root is not the entry file.
const OTHER_ROUTERS = ["wouter", "@reach/router", "@tanstack/react-location", "navigo"];
// TanStack's default search parsing turns the `filters` JSON array into objects, which nuqs reads as `[object Object]`.
const TANSTACK_NOTE =
  "Also, where you call createRouter, keep search values as strings, or the filters in the URL are lost:\n  parseSearch: parseSearchWith((value) => value),\n  stringifySearch: stringifySearchWith(JSON.stringify),\n(both from @tanstack/react-router).";
const TANSTACK_START = "<body>\n  <NuqsAdapter>{children}</NuqsAdapter>\n  <Scripts />\n</body>";

/**
 * The adapter step, only where the file is certain: exactly one root file that is a regular file, in one of these setups:
 * Next.js with one router and default page extensions, plain Vite + React (no router), TanStack Router or Start with a
 * file-based root route, and React Router v7 or v8 in framework mode. Anything else returns `undefined` and the caller
 * links the docs. A step names a file that exists. Nuqs paths: https://nuqs.dev/docs/adapters.
 */
export function nuqsAdapterStep({ pkg, has, isFile, nextConfig, indexHtml, installedReactRouter }: ProjectFacts): AdapterStep | undefined {
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  // The one existing file with this base name, or `undefined` for none or several.
  const only = (base: string) => {
    const found = EXTENSIONS.map((extension) => `${base}.${extension}`).filter(isFile);
    return found.length === 1 ? found[0] : undefined;
  };
  const step = (file: string | undefined, importPath: string, snippet: string, note?: string) => file ? { file, importPath, snippet, note } : undefined;
  const some = (...names: string[]) => names.some((name) => deps[name]);

  if (deps["next"]) {
    // Custom page extensions change which files Next.js reads. A config that sets them, or that may get them from another
    // file (anything imported or required besides the `next` types), goes to the docs.
    const config = nextConfig
      ?.replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "")
      .replace(/^\s*import\s+type\s[^\n]*from\s+["']next["'];?\s*$/gm, "");
    if (config && /pageExtensions|\bimport\b|\brequire\s*\(|\.\.\./.test(config)) return undefined;
    const app = ["app", "src/app"].find(has);
    const pages = ["pages", "src/pages"].find(has);
    // Any `pages/` folder next to `app/` may hold routes the App Router layout does not wrap.
    if (app && !pages) return step(only(`${app}/layout`), "nuqs/adapters/next/app", NEXT_APP);
    if (pages && !app) return step(only(`${pages}/_app`), "nuqs/adapters/next/pages", NEXT_PAGES);
    return undefined;
  }

  const tanstack = some("@tanstack/react-router", "@tanstack/react-start");
  const reactRouter = some("react-router", "react-router-dom", "@react-router/dev");
  // Two routers, or Remix (not supported): which one owns the URL is not certain.
  if ((tanstack && reactRouter) || some("@remix-run/react")) return undefined;
  if (tanstack) {
    // Start renders the document in the root route's `shellComponent`; a plain TanStack Router app renders `<Outlet />`.
    // Both use the one adapter. A code-based router has no `__root` file, so it goes to the docs.
    const start = some("@tanstack/react-start");
    return step(only("src/routes/__root"), "nuqs/adapters/tanstack-router", start ? TANSTACK_START : OUTLET, TANSTACK_NOTE);
  }
  if (reactRouter) {
    // Framework mode only (`@react-router/dev`): `app/root.tsx`. Library and data mode own `main` and go to the docs.
    // The installed version, else the one range that stays inside one major; the dev package must be on the same major.
    const major = majorOf(installedReactRouter ?? deps["react-router"]);
    const dev = majorOf(deps["@react-router/dev"]);
    return deps["@react-router/dev"] && major === dev && (major === 7 || major === 8) ? step(only("app/root"), `nuqs/adapters/react-router/v${major}`, OUTLET) : undefined;
  }
  // Plain Vite SPA: the entry is the one module script in `index.html`, so a Vite-based framework without one is not this.
  if (deps["vite"] && deps["react"] && indexHtml && !some(...OTHER_ROUTERS)) {
    const entries = [...indexHtml.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<script\b[^>]*>/gi)]
      .filter(([tag]) => /\btype\s*=\s*["']?module\b/i.test(tag))
      .map(([tag]) => /\bsrc\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]);
    const entry = entries.length === 1 ? entries[0]?.replace(/^\.?\//, "").replace(/[?#].*$/, "") : undefined;
    if (entry?.startsWith("src/") && /\.(tsx|jsx|ts|js)$/.test(entry) && isFile(entry)) return step(entry, "nuqs/adapters/react", VITE);
  }
}

/** The one major a version or range stays inside, or `undefined` (a range like `^7 || ^8` or `>=7` spans several). */
function majorOf(range: string | undefined) {
  const valid = range ? validRange(range) : null;
  const major = valid ? minVersion(valid)?.major : undefined;
  return valid && major !== undefined && !intersects(valid, `>=${major + 1}.0.0`) ? major : undefined;
}

const indent = (text: string) => text.replace(/^/gm, "  ");

/** The text `add` prints after installing nuqs. It never edits files and never guesses: unsure means the docs link. */
export async function nuqsAdapterNotice(cwd: string): Promise<string | undefined> {
  const pkg = await readJson<PackageJson>(join(cwd, "package.json"));
  if (!pkg) return undefined;
  const config = NEXT_CONFIGS.find((name) => existsSync(join(cwd, name)));
  const step = nuqsAdapterStep({
    pkg,
    has: (path) => existsSync(join(cwd, path)),
    isFile: (path) => statSync(join(cwd, path), { throwIfNoEntry: false })?.isFile() ?? false,
    nextConfig: config && (await readFile(join(cwd, config), "utf8")),
    indexHtml: await readFile(join(cwd, "index.html"), "utf8").catch(() => undefined),
    installedReactRouter: (await readJson<{ version?: string }>(join(cwd, "node_modules/react-router/package.json")))?.version,
  });
  const intro = "The table keeps its state in the URL through nuqs. If your app is not wrapped in NuqsAdapter yet, add it once yourself; the CLI does not edit your layout.";
  if (!step) return `${intro}\nFind the adapter for your router: ${DOCS}`;
  return `${intro}\n\nIn ${step.file}:\n${indent(`import { NuqsAdapter } from "${step.importPath}";`)}\n\n${indent(step.snippet)}${step.note ? `\n\n${step.note}` : ""}`;
}
