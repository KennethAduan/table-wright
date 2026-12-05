import { buildRegistry, type RegistryItem } from "@repo/registry/build";
import type { Base } from "@repo/registry/canonical";
import { addStamp, parseStamp } from "@repo/registry/stamp";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { run as defaultRun, type Run } from "../project/run";

export const repoRoot = join(import.meta.dirname, "../../../..");

/** Builds the registry into a temp folder, the way `bun run registry:build` does into `apps/docs/public/r`. */
export async function buildTestRegistry() {
  const outDir = await mkdtemp(join(tmpdir(), "tablewright-registry-"));
  await buildRegistry({ root: repoRoot, outDir });
  return outDir;
}

export type RegistryFile = RegistryItem["files"][number];

/** Replaces the body of a registry file, keeping its path: the stamp is written again for the new body. */
export const setBody = (file: RegistryFile, body: string) => void (file.content = addStamp(file.path, "0.1.0", body));
export const bodyOf = (file: RegistryFile) => parseStamp(file.content)!.body;

/**
 * The next release of a built registry: a copy in which `edit` may change the items (bodies, files, dependencies).
 * Every file is stamped with `version` again and the `registry.json` index follows, as a real build does.
 */
export async function nextRegistry(registry: string, edit: (items: Record<string, RegistryItem>) => void, { base = "base", version = "0.2.0" }: { base?: Base; version?: string } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "tablewright-registry-next-"));
  projects.push(dir);
  await cp(registry, dir, { recursive: true });
  const folder = join(dir, "react", base);
  const index = JSON.parse(await readFile(join(folder, "registry.json"), "utf8")) as { items: { name: string; files: unknown[]; meta: { version: string } }[] };
  const items: Record<string, RegistryItem> = {};
  for (const { name } of index.items) items[name] = JSON.parse(await readFile(join(folder, `${name}.json`), "utf8")) as RegistryItem;
  edit(items);
  for (const entry of index.items) {
    const item = items[entry.name]!;
    item.meta.version = version;
    for (const file of item.files) file.content = addStamp(file.path, version, parseStamp(file.content)!.body);
    entry.meta.version = version;
    entry.files = item.files.map(({ content: _content, ...file }) => file);
    await writeFile(join(folder, `${entry.name}.json`), `${JSON.stringify(item, null, 2)}\n`);
  }
  await writeFile(join(folder, "registry.json"), `${JSON.stringify(index, null, 2)}\n`);
  return dir;
}

/** Makes the CLI use the `shadcn` of this repository instead of `npx shadcn@latest`. */
export function useLocalShadcn() {
  process.env["TABLEWRIGHT_SHADCN"] = JSON.stringify([process.execPath, createRequire(import.meta.url).resolve("shadcn")]);
}

const projects: string[] = [];

/** Removes every project `makeProject` made. */
export async function removeProjects() {
  await Promise.all(projects.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
}

export interface ProjectOptions {
  /** `components.json` `style`; `undefined` leaves it out (legacy projects). */
  style?: string;
  srcDir?: boolean;
  dependencies?: Record<string, string>;
  lockfile?: string;
  aliases?: { ui: string; utils: string };
  /** `components.json` `aliases.lib` and `aliases.components`. */
  lib?: string;
  components?: string;
  /** tsconfig `paths`; the default maps `@/*` to the project root (`src`). */
  paths?: Record<string, string[]>;
  /** shadcn components that already exist in the project. */
  ui?: string[];
  /** Install a `typescript` the CLI can load (6.x: it has the compiler API), as a real project has. */
  typescript?: boolean;
}

/** A Next.js project with a shadcn `components.json`, enough for `shadcn info` and the CLI. */
export async function makeProject({
  style = "base-nova",
  srcDir = true,
  dependencies = { next: "16.3.8", react: "19.2.8", "react-dom": "19.2.8" },
  lockfile = "bun.lock",
  aliases = { ui: "@/components/ui", utils: "@/lib/utils" },
  lib = "@/lib",
  components = "@/components",
  paths = { "@/*": [srcDir ? "./src/*" : "./*"] },
  ui = [],
  typescript = true,
}: ProjectOptions = {}) {
  const cwd = await mkdtemp(join(tmpdir(), "tablewright-project-"));
  projects.push(cwd);
  const root = srcDir ? "src" : ".";
  const write = async (path: string, content: string) => {
    await mkdir(join(cwd, path, ".."), { recursive: true });
    await writeFile(join(cwd, path), content);
  };
  await write("package.json", JSON.stringify({ name: "fixture", private: true, dependencies }));
  await write(lockfile, "");
  await write(
    "tsconfig.json",
    JSON.stringify({ compilerOptions: { baseUrl: ".", paths, jsx: "preserve" } }),
  );
  await write(
    "components.json",
    JSON.stringify({
      $schema: "https://ui.shadcn.com/schema.json",
      ...(style ? { style } : {}),
      rsc: true,
      tsx: true,
      tailwind: { config: "", css: `${root}/app/globals.css`, baseColor: "neutral", cssVariables: true },
      aliases: { components, utils: aliases.utils, ui: aliases.ui, lib, hooks: "@/hooks" },
    }),
  );
  await write(`${root}/app/globals.css`, '@import "tailwindcss";\n');
  for (const name of ui) await write(`${root}/${aliases.ui.replace("@/", "")}/${name}.tsx`, "// mine\n");
  if (typescript) {
    await mkdir(join(cwd, "node_modules"), { recursive: true });
    await symlink(dirname(createRequire(import.meta.url).resolve("typescript-legacy/package.json")), join(cwd, "node_modules/typescript"));
  }
  return cwd;
}

/** A `Run` that answers `shadcn info` for real and records every other command instead of running it. */
export function recordingRun() {
  const commands: string[][] = [];
  const run: Run = (command, options) => {
    if (options.capture) return defaultRun(command, options);
    commands.push(command);
    return Promise.resolve("");
  };
  return { run, commands };
}
