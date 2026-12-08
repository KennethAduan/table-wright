import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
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
}

/**
 * The adapter step, only where the file is certain: a Next.js app with one router, default page extensions and exactly
 * one root file. Anything else returns `undefined` and the caller links the docs. A step names a file that exists.
 * Nuqs paths: https://nuqs.dev/docs/adapters.
 */
export function nuqsAdapterStep({ pkg, has, isFile, nextConfig }: ProjectFacts): AdapterStep | undefined {
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  // Custom page extensions change which files Next.js reads. A config that sets them, or that may get them from another
  // file (anything imported or required besides the `next` types), goes to the docs.
  const config = nextConfig
    ?.replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/^\s*import\s+type\s[^\n]*from\s+["']next["'];?\s*$/gm, "");
  if (!deps["next"] || (config && /pageExtensions|\bimport\b|\brequire\s*\(|\.\.\./.test(config))) return undefined;
  // The one existing file with this base name, or `undefined` for none or several.
  const only = (base: string) => {
    const found = EXTENSIONS.map((extension) => `${base}.${extension}`).filter(isFile);
    return found.length === 1 ? found[0] : undefined;
  };
  const app = ["app", "src/app"].find(has);
  const pages = ["pages", "src/pages"].find(has);
  // Any `pages/` folder next to `app/` may hold routes the App Router layout does not wrap.
  if (app && !pages) {
    const file = only(`${app}/layout`);
    return file ? { file, importPath: "nuqs/adapters/next/app", snippet: NEXT_APP } : undefined;
  }
  if (pages && !app) {
    const file = only(`${pages}/_app`);
    return file ? { file, importPath: "nuqs/adapters/next/pages", snippet: NEXT_PAGES } : undefined;
  }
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
  });
  const intro = "The table keeps its state in the URL through nuqs. If your app is not wrapped in NuqsAdapter yet, add it once yourself; the CLI does not edit your layout.";
  if (!step) return `${intro}\nFind the adapter for your router: ${DOCS}`;
  return `${intro}\n\nIn ${step.file}:\n${indent(`import { NuqsAdapter } from "${step.importPath}";`)}\n\n${indent(step.snippet)}`;
}
