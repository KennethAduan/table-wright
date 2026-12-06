import { highlight } from "fumadocs-core/highlight";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ReactNode } from "react";
import { BASES, type BaseId } from "@/components/demo/demo-base";

/** Server only: reads files at build time. The landing shows real source, never a copy typed into a component. */

const docsRoot = process.cwd();

/** What the install command of one base copies: the `data-table` item and the two it depends on. */
const INSTALLED_ITEMS = ["core", "use-data-table", "data-table"] as const;

/** Where each file lands with the default aliases, such as `lib/tablewright/sorting/cycle-sort.ts`. Paths only: the client never needs a file body. */
export type InstalledTree = string[];

/** `@lib/` and `@components/` are shadcn's placeholders for `aliases.lib` and `aliases.components`. */
const toTarget = (target: string) => target.replace(/^@lib\//, "lib/").replace(/^@components\//, "components/");

async function readInstalled(base: BaseId): Promise<{ files: InstalledTree; stamped: string }> {
  const files: InstalledTree = [];
  let stamped = "";
  for (const item of INSTALLED_ITEMS) {
    try {
      const json = JSON.parse(await readFile(path.join(docsRoot, "public/r/react", base, `${item}.json`), "utf8")) as {
        files: { path: string; target: string; content: string }[];
      };
      for (const file of json.files) {
        files.push(toTarget(file.target));
        if (file.path === "core/sorting/cycle-sort.ts") stamped = file.content.split("\n").slice(0, 9).join("\n");
      }
    } catch {
      // The registry is built before the site; in a bare checkout the tile says so instead of crashing the page.
    }
  }
  return { files, stamped };
}

export interface LandingSource {
  trees: Record<BaseId, InstalledTree>;
  /** The stamped head of one real core file, highlighted. */
  stamped: ReactNode;
}

const code = (source: string) =>
  highlight(source, { lang: "tsx", themes: { light: "github-light", dark: "github-dark" }, defaultColor: false });

export async function loadLandingSource(): Promise<LandingSource> {
  const trees = {} as Record<BaseId, InstalledTree>;
  let stamped = "";
  await Promise.all(
    BASES.map(async ({ id }) => {
      const installed = await readInstalled(id);
      trees[id] = installed.files;
      if (id === "base") stamped = installed.stamped;
    }),
  );
  return { trees, stamped: await code(stamped || "// Run `bun run registry:build` to see the installed file.") };
}
