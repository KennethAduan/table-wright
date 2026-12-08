import { join } from "node:path";
import { parseStamp, isEdited, normalizeText } from "@repo/registry/stamp";
import { createTwoFilesPatch } from "diff";
import { assertCompatible, destination, installPackages, missingPackages, planItems, readIfExists, readUserAliases, savedItems, writeItems, type FileState, type PlannedFile } from "../install/install";
import { CONFIG_FILE, DEFAULT_REGISTRY, readConfig, writeConfig, type TablewrightConfig } from "../project/config";
import { nuqsAdapterNotice } from "../project/nuqs-adapter";
import { CliError, detectFramework, detectPackageManager, packageName, readJson, type PackageJson } from "../project/project";
import { run as defaultRun, type Run } from "../project/run";
import { fetchJson, resolveItems } from "../registry/registry";
import { addComponents, coreAlias, defaultPaths, missingComponents, readShadcn } from "../shadcn/shadcn";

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

interface IndexItem {
  name: string;
  description: string;
  files: { target: string }[];
}

const hasFile = async (item: IndexItem, config: TablewrightConfig, cwd: string) =>
  (await Promise.all(item.files.map((file) => readIfExists(join(cwd, destination(file.target, config.paths)))))).some((content) => content !== undefined);

/** The items named, or every item that has a file in the project or a saved original (its files may all have moved since). A named item must be installed: `add` is for new ones. */
async function installedNames(items: string[], config: TablewrightConfig, registry: string, cwd: string) {
  const index = await fetchJson<{ items: IndexItem[] }>(registry, `react/${config.base}/registry.json`, cwd);
  const saved = new Set(await savedItems(cwd, config));
  const installed = new Set<string>();
  for (const item of index.items) if (saved.has(item.name) || (await hasFile(item, config, cwd))) installed.add(item.name);
  for (const name of items) {
    if (!installed.has(name) && index.items.some((item) => item.name === name)) throw new CliError(`${name} is not installed. Run \`tablewright add ${name}\` first.`);
  }
  return items.length ? items : [...installed];
}

interface InstallOptions extends AddOptions {
  /** `update`: see `WriteOptions`. */
  update?: boolean;
  dryRun?: boolean;
}

async function install(options: InstallOptions, config: TablewrightConfig) {
  const { cwd, update, dryRun } = options;
  const log = logOf(options);
  const run = options.run ?? defaultRun;
  const registry = options.registry ?? config.registry;
  const aliases = await readUserAliases(cwd, config);
  const names = update ? await installedNames(options.items, config, registry, cwd) : options.items;
  if (!names.length) return log("No Tablewright items are installed. Run `tablewright add data-table`.");
  const resolved = await resolveItems(names, { registry, base: config.base, cwd });
  const manager = await detectPackageManager(cwd);
  await assertCompatible(resolved.packages, cwd, manager);
  // Before any file is copied: shadcn adds the components of ITS base, which must be the base of the files.
  const shadcn = options.install !== false && resolved.components.length ? await readShadcn(cwd, manager, run) : undefined;
  if (shadcn && shadcn.base !== config.base) {
    throw new CliError(`${CONFIG_FILE} says the "${config.base}" base, but shadcn reports "${shadcn.base}", so the shadcn components it adds would not match these files. Fix components.json or ${CONFIG_FILE}, or use --no-install.`);
  }

  const results = await writeItems(resolved.items, config, aliases, cwd, { update, dryRun, warn: log });
  for (const { path, status, conflicts, proposal } of results) {
    if (update && status === "unchanged") continue;
    if (status === "skipped") log(`skipped ${path}: you edited it`);
    else if (status === "missing") log(`missing ${path}: you deleted it, so it is not restored (\`tablewright add\` restores it)`);
    else if (status === "proposed") {
      log(`${dryRun ? "would write" : "wrote"} ${proposal}: your edits merged with upstream, ${conflicts ? `${conflicts} conflict${conflicts > 1 ? "s" : ""} to resolve` : "no conflicts"}. ${path} is untouched.`);
    } else log(dryRun ? `would ${status === "wrote" ? "write" : "update"} ${path}` : `${status} ${path}`);
  }
  if (update) {
    for (const { path } of (await planItems(resolved.items, config, aliases, cwd)).removed) {
      log(`removed upstream ${path}: Tablewright no longer ships it; delete it yourself if you do not need it`);
    }
  }

  if (options.install === false || dryRun) {
    const packages = dryRun ? await missingPackages(resolved.packages, cwd) : resolved.packages;
    const components = dryRun && shadcn ? await missingComponents(resolved.components, shadcn) : resolved.components;
    if (packages.length) log(`${dryRun ? "Would install" : "Install"}: ${packages.join(" ")}`);
    if (components.length) log(`${dryRun ? "Would add" : "Add"} the shadcn components: ${components.join(" ")}`);
  } else {
    const packages = await installPackages(resolved.packages, cwd, manager, run);
    if (packages.length) log(`installed ${packages.join(", ")}`);
    if (shadcn) {
      const added = await addComponents(resolved.components, shadcn, manager, run);
      if (added.length) log(`added shadcn components ${added.join(", ")}`);
    }
  }
  // The Data Table needs the nuqs adapter; the Data Grid does not. Printed last so it is the next step the user sees.
  if (!update && !dryRun && resolved.packages.some((spec) => packageName(spec) === "nuqs")) {
    const notice = await nuqsAdapterNotice(cwd);
    if (notice) log(notice);
  }
}

export interface UpdateOptions extends Context {
  /** Items to update; none means every installed item. */
  items?: string[];
  /** Report what would happen and write nothing. */
  dryRun?: boolean;
  /** Install npm packages and shadcn components. `false` only prints what is needed. */
  install?: boolean;
}

/**
 * Applies upstream changes. A file you did not edit is replaced and new files are copied. A file you edited is never
 * touched: when upstream changed it too, a merge of both goes next to it as `<file>.tablewright-merge`.
 */
export async function update(options: UpdateOptions) {
  await install({ ...options, items: options.items ?? [], update: true }, await readConfig(options.cwd));
}

export interface DiffEntry {
  item: string;
  /** Path in the project. */
  path: string;
  state: FileState | "removed";
  /** The version in your file's stamp; `null` without a stamp or file. */
  installed: string | null;
  /** The version in the registry; `null` for a file upstream no longer has. */
  upstream: string | null;
}

export interface DiffResult {
  files: DiffEntry[];
  /** What `update` would install: npm packages (`name@version`) and shadcn components the items need and the project lacks. */
  dependencies: { packages: string[]; components: string[] };
  /** `update` would change something: an upstream change, a merge proposal, a new file or a dependency to install. A `restamp` is not one. */
  updates: boolean;
}

export interface DiffOptions extends Context {
  /** Items to check; none means every installed item. */
  items?: string[];
  /** Print the result as JSON instead of text. */
  json?: boolean;
}

const UPDATES = new Set<FileState>(["upstream-changed", "conflict", "new"]);

/** The patch from what your file came from to what upstream is now. */
function patchOf(file: PlannedFile) {
  const from = file.base ?? (file.existing === undefined ? "" : normalizeText(file.existing));
  const note = file.state === "conflict" && file.base === undefined ? " (no saved original: this patch also undoes your edits)" : "";
  return createTwoFilesPatch(file.path, file.path, from, file.content, "installed", "upstream").trimEnd() + note;
}

/** Shows what changed upstream since the versions you copied, file by file. Writes nothing. */
export async function diff(options: DiffOptions): Promise<DiffResult> {
  const { cwd } = options;
  const log = logOf(options);
  const config = await readConfig(cwd);
  const registry = options.registry ?? config.registry;
  const names = await installedNames(options.items ?? [], config, registry, cwd);
  const resolved = names.length ? await resolveItems(names, { registry, base: config.base, cwd }) : undefined;
  // A warning must not break `--json`.
  const warn = options.json ? (message: string) => console.error(message) : log;
  const planned = resolved ? await planItems(resolved.items, config, await readUserAliases(cwd, config), cwd, warn) : { files: [], removed: [] };
  const dependencies = { packages: [] as string[], components: [] as string[] };
  if (resolved) {
    dependencies.packages = await missingPackages(resolved.packages, cwd);
    if (resolved.components.length) {
      const shadcn = await readShadcn(cwd, await detectPackageManager(cwd), options.run ?? defaultRun);
      dependencies.components = await missingComponents(resolved.components, shadcn);
    }
  }
  const entries: DiffEntry[] = [
    ...planned.files.map((file) => ({ item: file.item, path: file.path, state: file.state, installed: file.installed ?? null, upstream: parseStamp(file.content)!.version })),
    ...planned.removed.map((file) => ({ ...file, state: "removed" as const, installed: null, upstream: null })),
  ];
  const pending = dependencies.packages.length + dependencies.components.length > 0;
  const result: DiffResult = {
    files: entries.filter((entry) => entry.state !== "unchanged"),
    dependencies,
    updates: pending || entries.some((entry) => entry.state !== "removed" && UPDATES.has(entry.state)),
  };
  if (options.json) {
    log(JSON.stringify(result, null, 2));
    return result;
  }
  if (!names.length) log("No Tablewright items are installed. Run `tablewright add data-table`.");
  for (const entry of result.files) {
    log(`${entry.state.padEnd(16)} ${entry.path}${entry.installed && entry.upstream && entry.installed !== entry.upstream ? ` (${entry.installed} -> ${entry.upstream})` : ""}`);
    const file = planned.files.find((candidate) => candidate.path === entry.path);
    if (file && UPDATES.has(file.state)) log(patchOf(file));
  }
  if (dependencies.packages.length) log(`needs packages: ${dependencies.packages.join(" ")}`);
  if (dependencies.components.length) log(`needs shadcn components: ${dependencies.components.join(" ")}`);
  const count = result.files.filter((entry) => UPDATES.has(entry.state as FileState)).length;
  log(result.updates ? `${count ? `${count} file${count > 1 ? "s" : ""} can be updated. ` : ""}Run \`tablewright update\` (add --dry-run to preview).` : "Nothing to update.");
  return result;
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
