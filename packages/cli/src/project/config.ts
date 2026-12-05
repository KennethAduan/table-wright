import { CANONICAL_REGISTRY_URL, type Base } from "@repo/registry/canonical";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CliError, readJson } from "./project";

export const CONFIG_FILE = "tablewright.json";
export const DEFAULT_REGISTRY = CANONICAL_REGISTRY_URL;

/** Spec §11, plus the shadcn base and the import alias of `paths.core`. */
export interface TablewrightConfig {
  framework: "react";
  base: Base;
  paths: { core: string; components: string };
  aliases: { core: string };
  registry: string;
}

export async function readConfig(cwd: string): Promise<TablewrightConfig> {
  const config = await readJson<TablewrightConfig>(join(cwd, CONFIG_FILE));
  if (!config) throw new CliError(`${CONFIG_FILE} not found. Run \`npx tablewright init\` first.`);
  return config;
}

/** `wx` creates the file only if nothing is at that path: not a config made since `init` looked, and not a symlink (a dangling one included). */
export async function writeConfig(cwd: string, config: TablewrightConfig) {
  try {
    await writeFile(join(cwd, CONFIG_FILE), `${JSON.stringify(config, null, 2)}\n`, { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new CliError(`${CONFIG_FILE} appeared while init was running (or is a symlink): left as it is.`);
    throw error;
  }
}
