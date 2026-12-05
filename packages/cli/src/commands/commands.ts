import { join } from "node:path";
import { parseStamp, isEdited } from "@repo/registry/stamp";
import { assertCompatible, destination, installPackages, readIfExists, readUserAliases, writeItems } from "../install/install";
import { CONFIG_FILE, DEFAULT_REGISTRY, readConfig, writeConfig, type TablewrightConfig } from "../project/config";
import { CliError, detectFramework, detectPackageManager, readJson, type PackageJson } from "../project/project";
import { run as defaultRun, type Run } from "../project/run";
import { fetchJson, resolveItems } from "../registry/registry";
import { addComponents, coreAlias, defaultPaths, readShadcn } from "../shadcn/shadcn";

export interface Context {
  cwd: string;
  /** Overrides `tablewright.json`'s registry: an http(s) URL, `file://` URL or folder. */
  registry?: string;
  log?: (message: string) => void;
  run?: Run;
}

const logOf = (context: Context) => context.log ?? console.log;

export interface InitOptions extends Context {
  base?: string;
  /** Allow `base` to differ from the base shadcn reports. */
  force?: boolean;
}

/** Detects the project, copies the core and then writes `tablewright.json`: a failed `init` leaves no config, so running it again starts over. */
export async function init(options: InitOptions) {
  const { cwd } = options;
  const log = logOf(options);
  const run = options.run ?? defaultRun;
  const pkg = await readJson<PackageJson>(join(cwd, "package.json"));
  if (!pkg) throw new CliError("package.json not found. Run this in your project folder.");
  const framework = detectFramework(pkg);
  // Only a missing file counts as missing: a dangling symlink is not "no config" to write through.
  if ((await readIfExists(join(cwd, CONFIG_FILE))) !== undefined) {
    log(`${CONFIG_FILE} already exists. Run \`tablewright add data-table\` to add components.`);
    return;
  }
  const manager = await detectPackageManager(cwd);
  const shadcn = await readShadcn(cwd, manager, run, options.base);
  if (shadcn.reportedBase && shadcn.reportedBase !== shadcn.base) {
    if (!options.force) {
      throw new CliError(`You passed --base ${shadcn.base}, but shadcn reports the "${shadcn.reportedBase}" base for this project, so its components would not match. Fix components.json, or pass --force to use --base anyway.`);
    }
    log(`Warning: --base ${shadcn.base} differs from the "${shadcn.reportedBase}" base shadcn reports, so ${shadcn.base} primitives will be mixed with your ${shadcn.reportedBase} ones.`);
  }
  const paths = defaultPaths(shadcn);
  const config: TablewrightConfig = {
    framework,
    base: shadcn.base,
    paths,
    aliases: { core: await coreAlias(shadcn, log) },
    registry: options.registry ?? DEFAULT_REGISTRY,
  };
  await install({ ...options, items: ["core"], install: false }, config);
  await writeConfig(cwd, config);
  log(`Wrote ${CONFIG_FILE}: ${framework}, ${shadcn.base} base, core in ${paths.core}, components in ${paths.components}.`);
  log("Next: tablewright add data-table");
}

export interface AddOptions extends Context {
  items: string[];
  /** Install npm packages and shadcn components. `false` only prints what is needed. */
  install?: boolean;
}

/** Copies items and what they depend on into the project. */
export async function add(options: AddOptions) {
  if (!options.items.length) throw new CliError("Name at least one item, for example `tablewright add data-table`.");
  await install(options, await readConfig(options.cwd));
}

async function install(options: AddOptions, config: TablewrightConfig) {
  const { cwd, items } = options;
  const log = logOf(options);
  const run = options.run ?? defaultRun;
  const registry = options.registry ?? config.registry;
  const aliases = await readUserAliases(cwd, config);
  const resolved = await resolveItems(items, { registry, base: config.base, cwd });
  const manager = await detectPackageManager(cwd);
  await assertCompatible(resolved.packages, cwd, manager);
  // Before any file is copied: shadcn adds the components of ITS base, which must be the base of the files.
  const shadcn = options.install !== false && resolved.components.length ? await readShadcn(cwd, manager, run) : undefined;
  if (shadcn && shadcn.base !== config.base) {
    throw new CliError(`${CONFIG_FILE} says the "${config.base}" base, but shadcn reports "${shadcn.base}", so the shadcn components it adds would not match these files. Fix components.json or ${CONFIG_FILE}, or use --no-install.`);
  }

  for (const { path, status } of await writeItems(resolved.items, config, aliases, cwd)) {
    log(status === "skipped" ? `skipped ${path}: you edited it` : `${status} ${path}`);
  }

  if (options.install === false) {
    if (resolved.packages.length) log(`Install: ${resolved.packages.join(" ")}`);
    if (resolved.components.length) log(`Add the shadcn components: ${resolved.components.join(" ")}`);
    return;
  }
  const packages = await installPackages(resolved.packages, cwd, manager, run);
  if (packages.length) log(`installed ${packages.join(", ")}`);
  if (shadcn) {
    const added = await addComponents(resolved.components, shadcn, manager, run);
    if (added.length) log(`added shadcn components ${added.join(", ")}`);
  }
}

interface IndexItem {
  name: string;
  description: string;
  files: { target: string }[];
}

/** Prints every item of the user's base and the version of its files in the project. */
export async function list(options: Context) {
  const { cwd } = options;
  const log = logOf(options);
  const config = await readConfig(cwd);
  const registry = options.registry ?? config.registry;
  const index = await fetchJson<{ items: IndexItem[] }>(registry, `react/${config.base}/registry.json`, cwd);
  log(`Tablewright items for ${config.framework}, ${config.base} base (${registry}):`);
  for (const item of index.items) {
    log(`  ${item.name.padEnd(28)} ${(await installedVersion(item, config, cwd)).padEnd(24)} ${item.description}`);
  }
}

/** `0.1.0`, `partial`, `not installed`, with ` (edited)` when a file no longer matches its stamp. */
async function installedVersion(item: IndexItem, config: TablewrightConfig, cwd: string) {
  const contents = await Promise.all(
    item.files.map((file) => readIfExists(join(cwd, destination(file.target, config.paths)))),
  );
  const present = contents.filter((content) => content !== undefined);
  if (!present.length) return "not installed";
  const versions = [...new Set(present.map((content) => parseStamp(content)?.version ?? "unstamped"))];
  const edited = present.some(isEdited) ? " (edited)" : "";
  return `${present.length < contents.length ? "partial" : versions.join(", ")}${edited}`;
}
