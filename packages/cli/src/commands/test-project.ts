import { buildRegistry } from "@repo/registry/build";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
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
